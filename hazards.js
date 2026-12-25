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
