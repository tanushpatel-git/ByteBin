import { Plate } from "@/components/iso/react/draw";
import "@/components/iso/iso.css";
import BinIndexLive from "./live";
import { BEST_CHUNK, READOUT, TOP_K } from "./model";
import "./bin-index.css";

export default function BinIndexFigure() {
  return (
    <div className="iso bin-index">
      <Plate
        fig="Fig. 04"
        title="the concept machine"
        hint="index · retrieve · read · answer · store"
        readout={READOUT.answer}
        keys={[
          { mark: "lit", label: "the chunk the retriever chose" },
          { mark: "dim", label: "the rest of the file" },
        ]}
        caption={`Eighteen chunks of one file. The comb takes the ${TOP_K} best by cosine, the lens reads ${BEST_CHUNK.path.split("/").pop()} at 0.87, and the answer is filed.`}
      >
        <BinIndexLive />
      </Plate>
    </div>
  );
}
