import type {
  AnimatedActor,
  DefensePlayType,
  FieldAnimationData,
  OffensePlayType,
  PatChoice,
  Point2D,
  TeamSide,
} from './types';

/**
 * Converts offense-relative yard (0..100) to SVG X coordinate (10..110).
 * Home attacks Left -> Right (direction = +1): yard 0 => x=10, yard 100 => x=110
 * Away attacks Right -> Left (direction = -1): yard 0 => x=110, yard 100 => x=10
 */
export function yardToFieldX(ballYard: number, offenseSide: TeamSide): number {
  const clamped = Math.max(-5, Math.min(105, ballYard));
  return offenseSide === 'home' ? 10 + clamped : 110 - clamped;
}

export function getAttackDirection(offenseSide: TeamSide): 1 | -1 {
  return offenseSide === 'home' ? 1 : -1;
}

function clampX(x: number): number {
  return Math.max(2, Math.min(118, x));
}

function clampY(y: number): number {
  return Math.max(8, Math.min(92, y));
}

export interface BuildAnimationInput {
  id: number;
  playType: OffensePlayType | PatChoice;
  defensePlay: DefensePlayType;
  offenseSide: TeamSide;
  startYard: number;
  endYard: number;
  isComplete?: boolean;
  isInterception?: boolean;
  isSack?: boolean;
  isKickGood?: boolean;
  headline: string;
  subline: string;
  tone: FieldAnimationData['tone'];
}

export function buildFieldAnimation(input: BuildAnimationInput): FieldAnimationData {
  const dir = getAttackDirection(input.offenseSide);
  const losX = yardToFieldX(input.startYard, input.offenseSide);
  const endX = yardToFieldX(input.endYard, input.offenseSide);

  const isPass =
    input.playType === 'SHORT_PASS' ||
    input.playType === 'PLAY_ACTION' ||
    input.playType === 'DEEP_PASS' ||
    input.playType === 'TWO_POINT';

  const isKick =
    input.playType === 'PUNT' ||
    input.playType === 'FIELD_GOAL' ||
    input.playType === 'EXTRA_POINT';

  const actors: AnimatedActor[] = [];

  // Offensive line (3 interior dots for visual clarity)
  const olYs = [42, 50, 58];
  olYs.forEach((y, idx) => {
    actors.push({
      id: `OL${idx}`,
      role: 'offense',
      label: idx === 1 ? 'C' : 'OL',
      start: { x: clampX(losX - dir * 1.2), y },
      mid: { x: clampX(losX + dir * (isPass ? -1.8 : 1.5)), y: y + (idx - 1) * 1.2 },
      end: { x: clampX(losX + dir * (isPass ? -2.2 : 2.8)), y: y + (idx - 1) * 2 },
    });
  });

  // Defensive front (3 X icons)
  const dlYs = [41, 50, 59];
  dlYs.forEach((y, idx) => {
    const rushDepth =
      input.defensePlay === 'ALL_OUT_BLITZ'
        ? -4.5
        : input.defensePlay === 'RUN_STOP'
          ? -2.8
          : -1.8;
    actors.push({
      id: `DL${idx}`,
      role: 'defense',
      label: 'DL',
      start: { x: clampX(losX + dir * 1.6), y },
      mid: { x: clampX(losX + dir * (rushDepth * 0.5)), y: y + (idx - 1) * 1.5 },
      end: {
        x: input.isSack ? clampX(endX) : clampX(losX + dir * rushDepth),
        y: input.isSack ? 50 : y + (idx - 1) * 2.5,
      },
    });
  });

  let ballStart: Point2D = { x: clampX(losX - dir * 4), y: 50 };
  let ballMid: Point2D = { x: clampX((losX + endX) / 2), y: 50 };
  let ballEnd: Point2D = { x: clampX(endX), y: 50 };

  if (input.playType === 'INSIDE_RUN') {
    // QB hands off to RB charging inside gap
    const rbStart = { x: clampX(losX - dir * 6.5), y: 50 };
    const rbMid = { x: clampX(losX + dir * Math.min(3, (input.endYard - input.startYard) * 0.4)), y: 47 };
    const rbEnd = { x: clampX(endX), y: 45 };

    actors.push(
      {
        id: 'QB',
        role: 'offense',
        label: 'QB',
        start: { x: clampX(losX - dir * 3.5), y: 50 },
        mid: { x: clampX(losX - dir * 4.5), y: 53 },
        end: { x: clampX(losX - dir * 5), y: 56 },
      },
      {
        id: 'RB',
        role: 'offense',
        label: 'RB',
        isBallCarrier: true,
        start: rbStart,
        mid: rbMid,
        end: rbEnd,
      },
      {
        id: 'WR1',
        role: 'offense',
        label: 'WR',
        start: { x: clampX(losX - dir * 1.2), y: 18 },
        mid: { x: clampX(losX + dir * 5), y: 20 },
        end: { x: clampX(losX + dir * 10), y: 22 },
      },
      {
        id: 'WR2',
        role: 'offense',
        label: 'WR',
        start: { x: clampX(losX - dir * 1.2), y: 82 },
        mid: { x: clampX(losX + dir * 5), y: 78 },
        end: { x: clampX(losX + dir * 9), y: 76 },
      },
      // LBs & Safeties crashing inside
      {
        id: 'LB1',
        role: 'defense',
        label: 'LB',
        start: { x: clampX(losX + dir * 5.5), y: 40 },
        mid: { x: clampX(losX + dir * 3.5), y: 44 },
        end: { x: clampX(endX + dir * 1), y: 46 },
      },
      {
        id: 'LB2',
        role: 'defense',
        label: 'LB',
        start: { x: clampX(losX + dir * 5.5), y: 60 },
        mid: { x: clampX(losX + dir * 4), y: 53 },
        end: { x: clampX(endX + dir * 1.5), y: 49 },
      },
      {
        id: 'CB1',
        role: 'defense',
        label: 'CB',
        start: { x: clampX(losX + dir * 5), y: 18 },
        mid: { x: clampX(losX + dir * 8), y: 22 },
        end: { x: clampX(losX + dir * 11), y: 26 },
      },
      {
        id: 'S1',
        role: 'defense',
        label: 'S',
        start: { x: clampX(losX + dir * 12), y: 50 },
        mid: { x: clampX(losX + dir * 9), y: 48 },
        end: { x: clampX(endX + dir * 3), y: 45 },
      }
    );

    ballStart = rbStart;
    ballMid = rbMid;
    ballEnd = rbEnd;
  } else if (input.playType === 'OUTSIDE_RUN') {
    // RB sweeps outside toward top sideline
    const rbStart = { x: clampX(losX - dir * 6), y: 54 };
    const rbMid = { x: clampX(losX - dir * 1), y: 26 };
    const rbEnd = { x: clampX(endX), y: 20 };

    actors.push(
      {
        id: 'QB',
        role: 'offense',
        label: 'QB',
        start: { x: clampX(losX - dir * 3.5), y: 50 },
        mid: { x: clampX(losX - dir * 4), y: 44 },
        end: { x: clampX(losX - dir * 4.5), y: 42 },
      },
      {
        id: 'RB',
        role: 'offense',
        label: 'RB',
        isBallCarrier: true,
        start: rbStart,
        mid: rbMid,
        end: rbEnd,
      },
      {
        id: 'WR1',
        role: 'offense',
        label: 'WR',
        start: { x: clampX(losX - dir * 1.2), y: 18 },
        mid: { x: clampX(losX + dir * 3), y: 22 },
        end: { x: clampX(losX + dir * 7), y: 25 },
      },
      {
        id: 'TE',
        role: 'offense',
        label: 'TE',
        start: { x: clampX(losX - dir * 1.2), y: 34 },
        mid: { x: clampX(losX + dir * 2), y: 24 },
        end: { x: clampX(losX + dir * 6), y: 19 },
      },
      {
        id: 'LB1',
        role: 'defense',
        label: 'LB',
        start: { x: clampX(losX + dir * 5), y: 36 },
        mid: { x: clampX(losX + dir * 3), y: 26 },
        end: { x: clampX(endX + dir * 1), y: 22 },
      },
      {
        id: 'CB1',
        role: 'defense',
        label: 'CB',
        start: { x: clampX(losX + dir * 5), y: 18 },
        mid: { x: clampX(losX + dir * 4), y: 21 },
        end: { x: clampX(endX + dir * 2), y: 20 },
      },
      {
        id: 'LB2',
        role: 'defense',
        label: 'LB',
        start: { x: clampX(losX + dir * 5.5), y: 62 },
        mid: { x: clampX(losX + dir * 5), y: 42 },
        end: { x: clampX(endX), y: 32 },
      },
      {
        id: 'S1',
        role: 'defense',
        label: 'S',
        start: { x: clampX(losX + dir * 12), y: 48 },
        mid: { x: clampX(losX + dir * 10), y: 32 },
        end: { x: clampX(endX + dir * 3), y: 24 },
      }
    );

    ballStart = rbStart;
    ballMid = rbMid;
    ballEnd = rbEnd;
  } else if (isPass) {
    const isDeep = input.playType === 'DEEP_PASS';
    const isPA = input.playType === 'PLAY_ACTION';
    const targetDepth = Math.max(
      isDeep ? 18 : isPA ? 12 : 6,
      Math.abs(input.endYard - input.startYard)
    );
    const targetX = input.isSack ? clampX(endX) : clampX(losX + dir * targetDepth);
    const targetY = isDeep ? 22 : isPA ? 72 : 30;
    const qbDropX = clampX(losX - dir * (isDeep || isPA ? 7 : 5));

    const wr1End = { x: targetX, y: targetY };
    const wr2End = { x: clampX(losX + dir * (isDeep ? 16 : 9)), y: isDeep ? 78 : 74 };

    actors.push(
      {
        id: 'QB',
        role: 'offense',
        label: 'QB',
        isBallCarrier: input.isSack,
        start: { x: clampX(losX - dir * 3.5), y: 50 },
        mid: { x: qbDropX, y: 50 },
        end: input.isSack ? { x: clampX(endX), y: 50 } : { x: qbDropX, y: 49 },
      },
      {
        id: 'WR1',
        role: 'offense',
        label: 'WR',
        isBallCarrier: !input.isSack && !input.isInterception,
        start: { x: clampX(losX - dir * 1.2), y: isPA ? 82 : 18 },
        mid: {
          x: clampX(losX + dir * (targetDepth * 0.55)),
          y: isPA ? 78 : isDeep ? 18 : 26,
        },
        end: wr1End,
      },
      {
        id: 'WR2',
        role: 'offense',
        label: 'WR',
        start: { x: clampX(losX - dir * 1.2), y: isPA ? 18 : 82 },
        mid: { x: clampX(losX + dir * 6), y: isPA ? 25 : 74 },
        end: wr2End,
      },
      {
        id: 'RB',
        role: 'offense',
        label: 'RB',
        start: { x: clampX(losX - dir * 6), y: 57 },
        mid: { x: clampX(losX - dir * (isPA ? 3 : 4)), y: isPA ? 48 : 66 },
        end: { x: clampX(losX + dir * (isPA ? 2 : 4)), y: isPA ? 44 : 68 },
      },
      // Defensive coverage
      {
        id: 'CB1',
        role: 'defense',
        label: 'CB',
        isBallCarrier: input.isInterception,
        start: { x: clampX(losX + dir * 5), y: isPA ? 80 : 20 },
        mid: {
          x: clampX(losX + dir * (targetDepth * 0.65)),
          y: clampY(targetY + (isPA ? 3 : -3)),
        },
        end: {
          x: clampX(targetX + dir * (input.isInterception ? 0 : 1.5)),
          y: clampY(targetY + (input.isInterception ? 0 : 3)),
        },
      },
      {
        id: 'CB2',
        role: 'defense',
        label: 'CB',
        start: { x: clampX(losX + dir * 5), y: isPA ? 20 : 80 },
        mid: { x: clampX(losX + dir * 9), y: isPA ? 26 : 75 },
        end: { x: clampX(wr2End.x + dir * 2), y: wr2End.y },
      },
      {
        id: 'LB1',
        role: 'defense',
        label: 'LB',
        start: { x: clampX(losX + dir * 5), y: 45 },
        mid: {
          x: clampX(losX + dir * (input.defensePlay === 'ALL_OUT_BLITZ' ? -1 : 6)),
          y: 47,
        },
        end: {
          x: clampX(
            input.defensePlay === 'ALL_OUT_BLITZ' ? qbDropX + dir * 1 : losX + dir * 8
          ),
          y: 48,
        },
      },
      {
        id: 'S1',
        role: 'defense',
        label: 'S',
        start: { x: clampX(losX + dir * 14), y: 50 },
        mid: {
          x: clampX(losX + dir * (isDeep ? 20 : 13)),
          y: clampY((50 + targetY) / 2),
        },
        end: {
          x: clampX(targetX + dir * 3),
          y: clampY(targetY + 6),
        },
      }
    );

    if (input.isSack) {
      ballStart = { x: clampX(losX - dir * 3.5), y: 50 };
      ballMid = { x: qbDropX, y: 50 };
      ballEnd = { x: clampX(endX), y: 50 };
    } else {
      ballStart = { x: qbDropX, y: 50 };
      ballMid = { x: clampX((qbDropX + targetX) / 2), y: clampY((50 + targetY) / 2 - 12) };
      ballEnd = { x: targetX, y: targetY };
    }
  } else {
    // PUNT / FIELD_GOAL / EXTRA_POINT
    const kickerX = clampX(losX - dir * (input.playType === 'PUNT' ? 11 : 7));
    const goalX = input.offenseSide === 'home' ? 116 : 4;
    const kickTargetX =
      input.playType === 'PUNT' ? clampX(endX) : goalX;
    const kickTargetY =
      input.playType === 'PUNT'
        ? 50
        : input.isKickGood
          ? 50
          : 26; // wide miss visually

    actors.push(
      {
        id: 'K',
        role: 'offense',
        label: input.playType === 'PUNT' ? 'P' : 'K',
        start: { x: kickerX, y: 50 },
        mid: { x: clampX(kickerX + dir * 1.5), y: 50 },
        end: { x: clampX(kickerX + dir * 2.5), y: 50 },
      },
      {
        id: 'GUN1',
        role: 'offense',
        label: 'ST',
        start: { x: clampX(losX - dir * 1.2), y: 20 },
        mid: { x: clampX(losX + dir * 12), y: 28 },
        end: { x: clampX(losX + dir * 22), y: 38 },
      },
      {
        id: 'GUN2',
        role: 'offense',
        label: 'ST',
        start: { x: clampX(losX - dir * 1.2), y: 80 },
        mid: { x: clampX(losX + dir * 12), y: 72 },
        end: { x: clampX(losX + dir * 22), y: 62 },
      },
      {
        id: 'RET',
        role: 'defense',
        label: 'RET',
        start: { x: clampX(kickTargetX), y: 50 },
        mid: { x: clampX(kickTargetX - dir * 2), y: 48 },
        end: { x: clampX(kickTargetX - dir * 4), y: 50 },
      }
    );

    ballStart = { x: kickerX, y: 50 };
    ballMid = {
      x: clampX((kickerX + kickTargetX) / 2),
      y: clampY(50 - 24),
    };
    ballEnd = { x: kickTargetX, y: kickTargetY };
  }

  return {
    id: input.id,
    playType: input.playType,
    offenseSide: input.offenseSide,
    direction: dir,
    startBallX: losX,
    endBallX: endX,
    isPass,
    isKick,
    actors,
    ballPath: {
      start: ballStart,
      mid: ballMid,
      end: ballEnd,
    },
    headline: input.headline,
    subline: input.subline,
    tone: input.tone,
  };
}
