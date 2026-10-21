"use client";

import * as React from "react";
import { IsoFigure } from "@/components/iso/react/draw";
import { useInView, useLoop, useReadout } from "@/components/iso/react/live";
import {
  AnswerArt,
  BarArt,
  BenchArt,
  BoxArt,
  BoxFrontWall,
  CardArt,
  CombArt,
  DeckArt,
  DialArt,
  LensArt,
  MotorArt,
  PenArt,
  PickedArt,
  RackArt,
  StageArt,
  StandArt,
} from "./art";
import { frameOf, type Frame } from "./frame";
import { CALM, LOOP, READOUT, poseAt, type Pose } from "./model";
import { HEIGHT, WIDTH } from "./view";

const setTransform = (node: SVGElement | null, value: string) => {
  if (node) node.setAttribute("transform", value);
};

export default function BinIndexLive() {
  const { anchor, say } = useReadout<HTMLDivElement>();
  const inView = useInView(anchor);

  const carry = React.useRef<SVGGElement>(null);
  const lens = React.useRef<SVGGElement>(null);
  const answer = React.useRef<SVGGElement>(null);
  const pen = React.useRef<SVGGElement>(null);
  const bar = React.useRef<SVGGElement>(null);
  const rod = React.useRef<SVGPathElement>(null);
  const needle = React.useRef<SVGPathElement>(null);
  const ink = React.useRef<SVGPathElement>(null);
  const scan = React.useRef<SVGPathElement>(null);

  const clock = React.useRef(CALM);
  const first = React.useMemo(() => frameOf(poseAt(CALM)), []);

  const apply = React.useCallback((frame: Frame, pose: Pose) => {
    setTransform(carry.current, frame.carry);
    setTransform(lens.current, frame.lens);
    setTransform(answer.current, frame.answer);
    setTransform(pen.current, frame.pen);
    setTransform(bar.current, frame.bar);
    rod.current?.setAttribute("d", frame.rod);
    needle.current?.setAttribute("d", frame.needle);
    ink.current?.setAttribute("d", frame.ink);
    scan.current?.setAttribute("d", frame.scan);
    carry.current?.toggleAttribute("data-lit", pose.lit);
    bar.current?.toggleAttribute("data-off", !pose.barOn);
    say(READOUT[pose.phase]);
  }, [say]);

  useLoop(
    (dt, calm) => {
      if (calm) {
        apply(frameOf(poseAt(CALM)), poseAt(CALM));
        return false;
      }
      clock.current += dt;
      if (clock.current >= LOOP) clock.current -= LOOP;
      const pose = poseAt(clock.current);
      apply(frameOf(pose), pose);
      return true;
    },
    inView,
  );

  return (
    <div ref={anchor} className="bin-figure-wrap">
      <IsoFigure width={WIDTH} height={HEIGHT} label="The ByteBin concept machine" className="bin-figure">
        <BenchArt />
        <DeckArt />
        <RackArt indices={[0, 1, 2, 3, 4, 5]} />
        <StageArt />
        <MotorArt />
        <g ref={carry} transform={first.carry} className="bin-carry">
          <CombArt />
          <PickedArt />
        </g>
        <path ref={rod} className="iso-line" data-tone="mid" d={first.rod} />
        <RackArt indices={[11, 12, 13, 14, 15, 16, 17]} />
        <LensArt groupRef={lens} scanRef={scan} />
        <DialArt needleRef={needle} />
        <AnswerArt />
        <BoxArt />
        <g ref={answer} transform={first.answer}>
          <CardArt />
          <path ref={ink} className="iso-line" data-tone="hi" data-free="" d={first.ink} />
        </g>
        <BoxFrontWall />
        <PenArt groupRef={pen} />
        <StandArt />
        <BarArt groupRef={bar} />
      </IsoFigure>
    </div>
  );
}
