import './style.css';
import { SuichuanGame } from './game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (canvas) {
  new SuichuanGame(canvas);
}
