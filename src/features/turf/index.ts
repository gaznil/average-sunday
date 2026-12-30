import { Group } from "three/webgpu";
import type { Feature } from "../../core/feature.ts";
import {
  BALL_RADIUS,
  createTurfPitchAndBall,
  goalColliders,
  TURF_X,
  TURF_Y,
  TURF_Z,
  type TurfBall,
} from "./ball.ts";
import { createTurfPlayers, type TurfPlayers } from "./players.ts";

const ACTIVATE_DIST = 155;

export default {
  build(_ctx, parts) {
    const object = new Group();
    object.name = "Turf goals, solid";
    parts.push({ object, colliders: goalColliders() });
  },

  start(game) {
    const { scene, camera, look } = game;
    const score = { red: 0, blue: 0 };
    let state: "far" | "building" | "here" | "failed" = "far";
    let ball: TurfBall | null = null;
    let players: TurfPlayers | null = null;

    async function open() {
      state = "building";
      try {
        const root = new Group();
        root.name = "Football Turf";
        const pitch = createTurfPitchAndBall(look);
        const matchPlayers = createTurfPlayers(game);
        root.add(pitch.root, matchPlayers.root);
        await look.late(root);
        scene.add(root);
        ball = pitch;
        players = matchPlayers;
        state = "here";
      } catch (e) {
        state = "failed";
        console.error("Turf", e);
      }
    }

    return {
      update(dt, time) {
        const dist = Math.hypot(camera.position.x - TURF_X, camera.position.z - TURF_Z);
        if (state === "far" && game.state.ready && dist < ACTIVATE_DIST) {
          void open();
        }
        if (!ball || !players || dist > ACTIVATE_DIST + 40) return;

        ball.update(dt, game, (team) => {
          score[team] += 1;
          players?.onGoal(team, game, time);
        });
        players.update(dt, time, game, ball);
      },

      read: () => ({
        active: state === "here",
        score: { red: score.red, blue: score.blue },
        ball: ball
          ? {
              x: ball.wx,
              y: ball.y,
              z: ball.wz,
              lx: ball.lx,
              lz: ball.lz,
              vx: ball.vx,
              vz: ball.vz,
            }
          : {
              x: TURF_X,
              y: TURF_Y + BALL_RADIUS,
              z: TURF_Z,
              lx: 0,
              lz: 0,
              vx: 0,
              vz: 0,
            },
        players: 8,
        goals: score.red + score.blue,
      }),
    };
  },
} satisfies Feature;
