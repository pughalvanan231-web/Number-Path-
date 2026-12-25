/* ==========================================================================
   hazards.js — Moving Hazards, Temp Blocks, Warnings, Collision & Safe Zones
   ========================================================================== */
(function (global) {
  "use strict";

  const NumberPath = (global.NumberPath = global.NumberPath || {});

  function createHazardState(level) {
    const h = level.hazards || {};
    return {
      spikes: (h.spikes || []).map((s) => ({
        r: s.r,
        c: s.c,
        period: s.period,
        armedOn: s.armedOn
      })),
      redTiles: (h.redTiles || []).map((pos) => ({
        r: pos[0],
        c: pos[1]
      })),
      dangerZones: (h.dangerZones || []).map((dz) => ({
        r: dz.r,
        c: dz.c,
        period: dz.period,
        warningOn: dz.warningOn,
        armedOn: dz.armedOn
      })),
      tempBlocked: (h.tempBlocked || []).map((tb) => ({
        r: tb.r,
        c: tb.c,
        period: tb.period,
        warningOn: tb.warningOn,
        blockedOn: tb.blockedOn
      })),
      safeTiles: (h.safeTiles || []).map((pos) => ({
        r: pos[0],
        c: pos[1]
      })),
      crumbles: (h.crumbles || []).map((pos) => ({
        r: pos[0],
        c: pos[1],
        broken: false
      })),
      sentinels: (h.sentinels || []).map((s) => ({
        path: s.path.map((p) => [p[0], p[1]]),
        index: s.index || 0,
        dir: s.dir || 1,
        pattern: s.pattern || "pingpong"
      })),
      switches: (h.switches || []).map((sw) => ({
        r: sw.r,
        c: sw.c,
        id: sw.id
      })),
      gates: (h.gates || []).map((g) => ({
        r: g.r,
        c: g.c,
        id: g.id,
        open: Boolean(g.open)
      })),
      restrictedZones: (h.restrictedZones || []).map((rz) => ({
        r: rz.r,
        c: rz.c,
        dr: rz.dr || 0,
        dc: rz.dc || 0,
        symbol:
          rz.symbol ||
          (rz.dr === -1 ? "↑" : rz.dr === 1 ? "↓" : rz.dc === -1 ? "←" : "→"),
        label: rz.label || ""
      }))
    };
  }

  function cloneHazardState(state) {
    return {
      spikes: state.spikes.map((s) => ({ ...s })),
      redTiles: state.redTiles.map((rt) => ({ ...rt })),
      dangerZones: state.dangerZones.map((dz) => ({ ...dz })),
      tempBlocked: state.tempBlocked.map((tb) => ({ ...tb })),
      safeTiles: state.safeTiles.map((st) => ({ ...st })),
      crumbles: state.crumbles.map((c) => ({ ...c })),
      sentinels: state.sentinels.map((s) => ({
        path: s.path.map((p) => [p[0], p[1]]),
        index: s.index,
        dir: s.dir,
        pattern: s.pattern
      })),
      switches: state.switches.map((sw) => ({ ...sw })),
      gates: state.gates.map((g) => ({ ...g })),
      restrictedZones: (state.restrictedZones || []).map((rz) => ({ ...rz }))
    };
  }

  function isSpikeArmed(spike, turn) {
    return turn % spike.period === spike.armedOn;
  }

  function turnsUntilSpikeArmed(spike, turn) {
    return (spike.armedOn - (turn % spike.period) + spike.period) % spike.period;
  }

  function isDangerZoneArmed(dz, turn) {
    return turn % dz.period === dz.armedOn;
  }

  function isDangerZoneWarning(dz, turn) {
    return turn % dz.period === dz.warningOn;
  }

  function turnsUntilDangerZoneArmed(dz, turn) {
    return (dz.armedOn - (turn % dz.period) + dz.period) % dz.period;
  }

  function isTempBlocked(tb, turn) {
    return turn % tb.period === tb.blockedOn;
  }

  function isTempBlockedWarning(tb, turn) {
    return turn % tb.period === tb.warningOn;
  }

  function getRedTileAt(hazardState, r, c) {
    return hazardState.redTiles.find((rt) => rt.r === r && rt.c === c) || null;
  }

  function getDangerZoneAt(hazardState, r, c) {
    return hazardState.dangerZones.find((dz) => dz.r === r && dz.c === c) || null;
  }

  function getTempBlockedAt(hazardState, r, c) {
    return hazardState.tempBlocked.find((tb) => tb.r === r && tb.c === c) || null;
  }

  function getSafeTileAt(hazardState, r, c) {
    return hazardState.safeTiles.find((st) => st.r === r && st.c === c) || null;
  }

  function getCrumbleAt(hazardState, r, c) {
    return hazardState.crumbles.find((cr) => cr.r === r && cr.c === c) || null;
  }

  function getGateAt(hazardState, r, c) {
    return hazardState.gates.find((g) => g.r === r && g.c === c) || null;
  }

  function getSpikeAt(hazardState, r, c) {
    return hazardState.spikes.find((s) => s.r === r && s.c === c) || null;
  }

  function getSwitchAt(hazardState, r, c) {
    return hazardState.switches.find((sw) => sw.r === r && sw.c === c) || null;
  }

  function getRestrictedZoneAt(hazardState, r, c) {
    if (!hazardState || !Array.isArray(hazardState.restrictedZones)) return null;
    return hazardState.restrictedZones.find((rz) => rz.r === r && rz.c === c) || null;
  }

  function canLeaveRestrictedZone(hazardState, r, c, dr, dc) {
    const zone = getRestrictedZoneAt(hazardState, r, c);
    if (!zone) return { ok: true, reason: "" };
    if (zone.dr === dr && zone.dc === dc) {
      return { ok: true, reason: "" };
    }
    return {
      ok: false,
      reason: "Restricted Zone: Exit " + zone.symbol + " only!"
    };
  }

  function isTileBlocked(hazardState, r, c, turn = 0) {
    const crumble = getCrumbleAt(hazardState, r, c);
    if (crumble && crumble.broken) {
      return { blocked: true, reason: "That glass tile already collapsed!" };
    }
    const gate = getGateAt(hazardState, r, c);
    if (gate && !gate.open) {
      return { blocked: true, reason: "Laser Gate " + gate.id + " is locked! Find its Switch." };
    }
    const tb = getTempBlockedAt(hazardState, r, c);
    if (tb && isTempBlocked(tb, turn)) {
      return { blocked: true, reason: "Tile is temporarily blocked! Wait a turn." };
    }
    return { blocked: false };
  }

  /**
   * Computes next movement step according to the hazard's movement pattern
   * ("pingpong" reverses at ends; "loop" wraps back to index 0).
   */
  function getNextSentinelStep(sentinel) {
    const len = sentinel.path.length;
    if (len <= 1) {
      return { index: sentinel.index, dir: sentinel.dir, pos: sentinel.path[0] };
    }

    if (sentinel.pattern === "loop") {
      const nextIdx = (sentinel.index + 1) % len;
      return {
        index: nextIdx,
        dir: 1,
        pos: sentinel.path[nextIdx]
      };
    }

    // Default: "pingpong"
    let dir = sentinel.dir;
    let nextIdx = sentinel.index + dir;
    if (nextIdx >= len || nextIdx < 0) {
      dir = -dir;
      nextIdx = sentinel.index + dir;
    }
    return {
      index: nextIdx,
      dir,
      pos: sentinel.path[nextIdx]
    };
  }

  /**
   * Returns active warning indicators for the current turn (used by renderer & AI).
   */
  function getWarningIndicators(hazardState, turn) {
    const warnings = [];
    hazardState.dangerZones.forEach((dz) => {
      if (isDangerZoneWarning(dz, turn)) {
        warnings.push({ r: dz.r, c: dz.c, type: "dangerZone" });
      }
    });
    hazardState.tempBlocked.forEach((tb) => {
      if (isTempBlockedWarning(tb, turn)) {
        warnings.push({ r: tb.r, c: tb.c, type: "tempBlocked" });
      }
    });
    hazardState.spikes.forEach((sp) => {
      if (turnsUntilSpikeArmed(sp, turn) === 1) {
        warnings.push({ r: sp.r, c: sp.c, type: "spike" });
      }
    });
    hazardState.sentinels.forEach((sent) => {
      const next = getNextSentinelStep(sent);
      warnings.push({ r: next.pos[0], c: next.pos[1], type: "sentinel" });
    });
    return warnings;
  }

  /**
   * Non-mutating collision prediction for safe-path highlighting & warnings.
   */
  function isTileDangerousOnTurn(hazardState, fromPos, toPos, nextTurn) {
    if (getRedTileAt(hazardState, toPos.r, toPos.c)) {
      return { dangerous: true, reason: "Dangerous Red Tile" };
    }
    const dz = getDangerZoneAt(hazardState, toPos.r, toPos.c);
    if (dz && isDangerZoneArmed(dz, nextTurn)) {
      return { dangerous: true, reason: "Temporary Danger Zone" };
    }
    const spike = getSpikeAt(hazardState, toPos.r, toPos.c);
    if (spike && isSpikeArmed(spike, nextTurn)) {
      return { dangerous: true, reason: "Armed Pulse Spike" };
    }
    for (let i = 0; i < hazardState.sentinels.length; i += 1) {
      const sent = hazardState.sentinels[i];
      const oldPos = sent.path[sent.index];
      const nextStep = getNextSentinelStep(sent);
      const newPos = nextStep.pos;
      const landed = newPos[0] === toPos.r && newPos[1] === toPos.c;
      const swapped =
        fromPos &&
        newPos[0] === fromPos.r &&
        newPos[1] === fromPos.c &&
        oldPos[0] === toPos.r &&
        oldPos[1] === toPos.c;
      if (landed || swapped) {
        return { dangerous: true, reason: "Moving Hazard" };
      }
    }
    return { dangerous: false };
  }

  /**
   * Explicit collision detection against static, temporary, and moving hazards.
   */
  function checkCollision(hazardState, fromPos, toPos, nextTurn) {
    if (getRedTileAt(hazardState, toPos.r, toPos.c)) {
      return { hit: true, reason: "Entered a Dangerous Red Tile!" };
    }
    const dz = getDangerZoneAt(hazardState, toPos.r, toPos.c);
    if (dz && isDangerZoneArmed(dz, nextTurn)) {
      return { hit: true, reason: "Caught in a Temporary Danger Zone!" };
    }
    const spike = getSpikeAt(hazardState, toPos.r, toPos.c);
    if (spike && isSpikeArmed(spike, nextTurn)) {
      return { hit: true, reason: "Stepped onto an armed Pulse Spike!" };
    }
    for (let i = 0; i < hazardState.sentinels.length; i += 1) {
      const sent = hazardState.sentinels[i];
      const oldPos = sent.path[sent.index];
      const newPos = sent.path[sent.index];
      const landedOnPlayer = newPos[0] === toPos.r && newPos[1] === toPos.c;
      const swappedWithPlayer =
        fromPos &&
        newPos[0] === fromPos.r &&
        newPos[1] === fromPos.c &&
        oldPos[0] === toPos.r &&
        oldPos[1] === toPos.c;
