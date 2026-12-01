// Module 4 (P2): virtual board on SDEV's real simulator + mini OCE sensor.
import BoardSim from '../board/BoardSim';
import OceSensor from '../board/OceSensor';

export default function Board() {
  return (
    <div className="card" style={{ display: 'grid', gap: 18 }}>
      <BoardSim />
      <OceSensor />
    </div>
  );
}
