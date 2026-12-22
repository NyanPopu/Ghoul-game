import './style.css';
import { mountGame } from './ui';

const root = document.getElementById('app');
if (root) mountGame(root);
