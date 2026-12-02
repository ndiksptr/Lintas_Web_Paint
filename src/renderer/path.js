// Convert sketch "ops" into Canvas Path2D objects or SVG path strings.

export function opsToPath2D(ops) {
  const p = new Path2D();
  for (const op of ops) {
    switch (op[0]) {
      case 'M': p.moveTo(op[1], op[2]); break;
      case 'L': p.lineTo(op[1], op[2]); break;
      case 'C': p.bezierCurveTo(op[1], op[2], op[3], op[4], op[5], op[6]); break;
      case 'Q': p.quadraticCurveTo(op[1], op[2], op[3], op[4]); break;
      case 'Z': p.closePath(); break;
    }
  }
  return p;
}

const r = (n) => Math.round(n * 100) / 100;

export function opsToSvgPath(ops, dx = 0, dy = 0) {
  let d = '';
  for (const op of ops) {
    switch (op[0]) {
      case 'M': d += `M${r(op[1] + dx)} ${r(op[2] + dy)} `; break;
      case 'L': d += `L${r(op[1] + dx)} ${r(op[2] + dy)} `; break;
      case 'C':
        d += `C${r(op[1] + dx)} ${r(op[2] + dy)} ${r(op[3] + dx)} ${r(op[4] + dy)} ${r(op[5] + dx)} ${r(op[6] + dy)} `;
        break;
      case 'Q': d += `Q${r(op[1] + dx)} ${r(op[2] + dy)} ${r(op[3] + dx)} ${r(op[4] + dy)} `; break;
      case 'Z': d += 'Z '; break;
    }
  }
  return d.trim();
}
