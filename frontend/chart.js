const colors = { grid: "#343c35", text: "#adb7ac", up: "#b8ec8c", down: "#ffac9f" };
const axes = { left: 5, right: 63, top: 15, bottom: 25 };

function surface(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  return { ctx, width, height };
}

export function sparkline(canvas, values, positive) {
  const { ctx, width, height } = surface(canvas);
  const low = Math.min(...values), span = Math.max(...values) - low || 1;
  ctx.strokeStyle = positive ? colors.up : colors.down;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  values.forEach((v, i) => {
    const x = 1 + i * (width - 2) / (values.length - 1);
    const y = 2 + (1 - (v - low) / span) * (height - 4);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

export function drawChart(canvas, quote, mode, selected) {
  const { ctx, width, height } = surface(canvas);
  const { left, top, bottom, right } = axes;
  const w = width - left - right, h = height - top - bottom;
  if (w < 10 || h < 10) return;
  const series = quote.history, last = series.length - 1, volume = mode === "volume";
  const values = series.map(point => point[mode]);
  const min = Math.min(...values), max = Math.max(...values);
  const pad = Math.max((max - min) * 0.12, 0.01);
  const lo = volume ? 0 : min - pad, hi = volume ? max * 1.08 : max + pad;
  const color = quote.change >= 0 ? colors.up : colors.down;
  const x = i => left + i * w / last;
  const y = value => top + (hi - value) / (hi - lo) * h;
  ctx.font = '12px Consolas, monospace';
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const v = hi - i * (hi - lo) / 4;
    ctx.beginPath(); ctx.setLineDash([2, 5]); ctx.strokeStyle = colors.grid;
    ctx.moveTo(left, y(v)); ctx.lineTo(w + left, y(v)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = colors.text;
    ctx.fillText(volume ? (v / 10000).toFixed(1) + "万" : v.toFixed(2), w + left + 9, y(v));
  }
  if (volume) {
    const bar = Math.max(1, w / series.length * 0.64);
    values.forEach((v, i) => {
      ctx.fillStyle = i === selected ? "#f4f9eb" : color;
      ctx.fillRect(Math.max(left, x(i) - bar / 2), y(v), bar, top + h - y(v));
    });
  } else {
    const line = new Path2D();
    values.forEach((v, i) => i ? line.lineTo(x(i), y(v)) : line.moveTo(x(i), y(v)));
    const area = new Path2D(line);
    area.lineTo(x(last), top + h); area.lineTo(left, top + h); area.closePath();
    const gradient = ctx.createLinearGradient(0, top, 0, top + h);
    gradient.addColorStop(0, color + "38"); gradient.addColorStop(1, color + "02");
    ctx.fillStyle = gradient; ctx.fill(area);
    ctx.lineWidth = 2.2; ctx.lineJoin = "round"; ctx.strokeStyle = color; ctx.stroke(line);
    ctx.beginPath(); ctx.arc(x(last), y(values[last]), 3, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  }
  ctx.fillStyle = colors.text;
  for (let j = 0; j <= 3; j++) {
    const i = Math.round(j * last / 3);
    ctx.textAlign = j === 0 ? "left" : j === 3 ? "right" : "center";
    ctx.fillText(series[i].time, x(i), height - 8);
  }
  if (selected !== null) {
    ctx.strokeStyle = colors.text; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(x(selected), top); ctx.lineTo(x(selected), top + h); ctx.stroke();
    ctx.fillStyle = "#f4f9eb"; ctx.beginPath(); ctx.arc(x(selected), y(values[selected]), 4, 0, Math.PI * 2); ctx.fill();
  }
}

export function pointAt(canvas, clientX, count) {
  const bounds = canvas.getBoundingClientRect();
  const fraction = (clientX - bounds.left - axes.left) / (bounds.width - axes.left - axes.right);
  return Math.round(Math.max(0, Math.min(1, fraction)) * (count - 1));
}
