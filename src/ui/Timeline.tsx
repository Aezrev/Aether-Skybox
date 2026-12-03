import { ChevronDown, Pause, Play, RotateCcw } from 'lucide-react';
import { IconButton, NumericControl } from './controls';

const timeRange = { min: 0, max: 600, step: 0.1 };

export function Timeline({ time, speed, playing, onPlay, onTime, onSpeed }: {
  time: number;
  speed: number;
  playing: boolean;
  onPlay: () => void;
  onTime: (time: number) => void;
  onSpeed: (speed: number) => void;
}) {
  return (
    <div className="timeline" aria-label="Preview animation">
      <IconButton label={playing ? 'Pause animation' : 'Play animation'} onClick={onPlay}>
        {playing ? <Pause size={15} /> : <Play size={15} />}
      </IconButton>
      <IconButton label="Reset time" onClick={() => onTime(0)}><RotateCcw size={14} /></IconButton>
      <NumericControl fieldId="animation-time" editKey="time.timeline" label="Time" description="Freeze the scene at this time for export."
        unit="s" range={timeRange} value={time} onChange={onTime} />
      <span className="select-well timeline-speed">
        <select aria-label="Playback speed" value={speed} onChange={(event) => onSpeed(Number(event.currentTarget.value))}>
          {[0.25, 0.5, 1, 2, 4].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
        </select>
        <ChevronDown size={12} aria-hidden="true" />
      </span>
    </div>
  );
}
