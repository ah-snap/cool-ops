import "./rateGauge.css";
import type { RateSnapshot } from "../../../hooks/useBulkStripeJob.ts";

interface RateGaugeProps {
    rate: RateSnapshot | null;
}

export default function RateGauge({ rate }: RateGaugeProps) {
    if (!rate) return null;

    const pctOfCap = Math.min(100, (rate.currentPerMinute / rate.hardCapPerMinute) * 100);
    const color =
        rate.currentPerMinute > rate.targetPerMinute * 1.5
            ? "#c62828"
            : rate.currentPerMinute > rate.targetPerMinute
            ? "#ed6c02"
            : "#2e7d32";

    return (
        <div className="rateGauge">
            <div className="rateGaugeLabel">
                Stripe requests: {rate.currentPerMinute}/min (target {rate.targetPerMinute}/min, hard cap{" "}
                {rate.hardCapPerMinute}/min)
            </div>
            <div className="rateGaugeTrack">
                <div className="rateGaugeFill" style={{ width: `${pctOfCap}%`, backgroundColor: color }} />
            </div>
        </div>
    );
}
