import * as React from "react";
import { Dots, FaceText, Line, Solid } from "@/components/iso/react/draw";
import {
  ANSWER_ART,
  BAR_ART,
  BENCH_ART,
  BOX_ART,
  CARD_ART,
  CARD_EDGE,
  COMB_ART,
  DECK_ART,
  DIAL_ART,
  LENS_ART,
  MOTOR_ART,
  PEN_ART,
  STAGE_ART,
  STAND_ART,
  TRAVEL_ART,
} from "./geometry";
import { PICKED } from "./view";

export function BenchArt() {
  return (
    <g className="bin-bench">
      <Solid paths={BENCH_ART.top} tone="lo" />
      {BENCH_ART.aprons.map((paths, index) => (
        <Solid key={index} paths={paths} tone="lo" />
      ))}
      {BENCH_ART.legs.map(([shaft, foot], index) => (
        <g key={index}>
          <Solid paths={shaft} tone="lo" />
          <Solid paths={foot} tone="lo" />
        </g>
      ))}
      <Solid paths={BENCH_ART.shelf} tone="lo" />
      <Line d={BENCH_ART.groove} tone="faint" />
      <Dots points={BENCH_ART.screws} tone="mid" size={0.9} />
      <Solid paths={BENCH_ART.plate} tone="mid" />
      <FaceText transform={BENCH_ART.plateText} size={5} tone="hi" anchor="middle">
        BYTEBIN
      </FaceText>
    </g>
  );
}

export function DeckArt() {
  return (
    <g className="bin-deck">
      <Solid paths={DECK_ART.floor} tone="lo" />
      <Solid paths={DECK_ART.backWall} tone="mid" />
      <Solid paths={DECK_ART.backRail} tone="mid" />
      <Solid paths={DECK_ART.frontRail} tone="mid" />
    </g>
  );
}

export function RackArt({ indices }: { indices: number[] }) {
  return (
    <g className="bin-rack">
      {indices.map((index) => (
        <Solid key={index} paths={CARD_ART[index]} tone="lo" className="bin-card" />
      ))}
      {indices.map((index) => (
        <Line key={index} d={CARD_EDGE[index]} tone="faint" />
      ))}
    </g>
  );
}

export function PickedArt() {
  return (
    <g className="bin-picked">
      {PICKED.map((index) => (
        <Solid key={index} paths={CARD_ART[index]} tone="hi" className="bin-card bin-picked" />
      ))}
      {PICKED.map((index) => (
        <Line key={index} d={CARD_EDGE[index]} tone="mid" />
      ))}
    </g>
  );
}

export function CombArt() {
  return (
    <g className="bin-comb">
      <Solid paths={COMB_ART.spine} tone="mid" />
      {COMB_ART.tines.map((paths, index) => (
        <Solid key={index} paths={paths} tone="mid" className="bin-tine" />
      ))}
      <Solid paths={COMB_ART.cap} tone="mid" />
    </g>
  );
}

export function MotorArt() {
  return (
    <g className="bin-motor">
      <Solid paths={MOTOR_ART.block} tone="mid" />
      <Line d={MOTOR_ART.band} tone="faint" />
      <Dots points={[MOTOR_ART.pin]} tone="hi" size={1.5} />
    </g>
  );
}

export function StageArt() {
  return (
    <g className="bin-stage">
      <Solid paths={STAGE_ART.slab} tone="mid" />
      {STAGE_ART.slots.map((d, index) => (
        <Line key={index} d={d} tone="faint" />
      ))}
      <Solid paths={STAGE_ART.backStop} tone="mid" />
      <Solid paths={STAGE_ART.rightCheek} tone="mid" />
      <Solid paths={STAGE_ART.postFoot} tone="mid" />
      <Solid paths={STAGE_ART.post} tone="mid" />
      <Solid paths={STAGE_ART.arm} tone="mid" />
      <Solid paths={STAGE_ART.slide} tone="mid" />
      <Solid paths={STAGE_ART.shade} tone="mid" />
      <g className="bin-bulb">
        <Dots points={[STAGE_ART.bulb]} tone="hi" size={1.5} />
      </g>
    </g>
  );
}

export function LensArt({ groupRef, scanRef }: { groupRef?: React.Ref<SVGGElement>; scanRef?: React.Ref<SVGPathElement> }) {
  return (
    <g ref={groupRef} className="bin-lens">
      <Solid paths={LENS_ART.collar} tone="mid" />
      <Solid paths={LENS_ART.link} tone="mid" />
      <Line d={LENS_ART.glass} tone="faint" />
      <Line d={LENS_ART.bezel} tone="hi" />
      <Line d={LENS_ART.hub} tone="hi" />
      <path ref={scanRef} className="iso-line" data-tone="lit" data-free="" d="" />
    </g>
  );
}

export function DialArt({ needleRef }: { needleRef?: React.Ref<SVGPathElement> }) {
  return (
    <g className="bin-dial">
      <Solid paths={DIAL_ART.base} tone="mid" />
      <Solid paths={DIAL_ART.puck} tone="mid" />
      <Line d={DIAL_ART.knurl} tone="faint" />
      <Line d={DIAL_ART.face} tone="faint" />
      <Line d={DIAL_ART.bezel} tone="hi" />
      <Line d={DIAL_ART.ticks.minor} tone="faint" />
      <Line d={DIAL_ART.ticks.major} tone="mid" />
      <Line d={DIAL_ART.hub} tone="hi" />
      <path ref={needleRef} className="iso-line" data-tone="hi" data-free="" d="" />
    </g>
  );
}

export function AnswerArt() {
  return (
    <g className="bin-answer">
      <Solid paths={ANSWER_ART.beam} tone="mid" />
      {ANSWER_ART.legs.map((paths, index) => (
        <Solid key={index} paths={paths} tone="mid" />
      ))}
      <Line d={TRAVEL_ART.beamTicks.minor} tone="faint" />
      <Line d={TRAVEL_ART.beamTicks.major} tone="mid" />
    </g>
  );
}

export function BoxArt() {
  return (
    <g className="bin-box">
      <Solid paths={BOX_ART.floor} tone="lo" />
      <Solid paths={BOX_ART.backWall} tone="mid" />
      <Solid paths={BOX_ART.farWall} tone="mid" />
      {BOX_ART.filed.map((paths, index) => (
        <Solid key={index} paths={paths} tone="lo" className="bin-card" />
      ))}
    </g>
  );
}

/** The near wall of the file box, painted over the filed card. */
export function BoxFrontWall() {
  return (
    <g className="bin-box-front">
      <Solid paths={BOX_ART.frontWall} tone="mid" />
    </g>
  );
}

export function StandArt() {
  return (
    <g className="bin-stand">
      <Solid paths={STAND_ART.base} tone="mid" />
      <Solid paths={STAND_ART.card} tone="hi" className="bin-card" />
      <Solid paths={STAND_ART.clip} tone="mid" />
      {STAND_ART.lines.map((d, index) => (
        <Line key={index} d={d} tone="faint" free />
      ))}
    </g>
  );
}

export function CardArt({ groupRef }: { groupRef?: React.Ref<SVGGElement> }) {
  return (
    <g ref={groupRef} className="bin-cardgroup">
      <Solid paths={ANSWER_ART.card} tone="mid" className="bin-card" />
      <Line d={ANSWER_ART.border} tone="faint" />
    </g>
  );
}

export function PenArt({ groupRef }: { groupRef?: React.Ref<SVGGElement> }) {
  return (
    <g ref={groupRef} className="bin-pen">
      <Solid paths={PEN_ART.carriage} tone="hi" />
      <Solid paths={PEN_ART.barrel} tone="hi" />
      <Solid paths={PEN_ART.tip} tone="hi" />
    </g>
  );
}

export function BarArt({ groupRef }: { groupRef?: React.Ref<SVGGElement> }) {
  return (
    <g ref={groupRef} className="bin-bar">
      <Solid paths={BAR_ART.blade} tone="hi" className="bin-lime" />
    </g>
  );
}
