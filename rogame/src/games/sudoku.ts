import type { Factory } from '../core/host';
import { Digits, dupes, peersOf } from '../core/digits';
import { SUDOKU, makeSudoku } from '../core/sudoku';
const f: Factory = c => { const { sol, puz } = makeSudoku(c.rng, c.diff); return new Digits(c, { cols: 9, rows: 9, max: 9, sol, given: puz.map(Boolean), peers: peersOf(81, SUDOKU), bad: v => dupes(v, SUDOKU), box: [3, 3] }); };
export default f;
