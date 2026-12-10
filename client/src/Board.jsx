import { useEffect, useRef, useState } from "react";

const TOOLS = ["pen", "eraser", "line", "rectangle"];

function drawShape(ctx, shape) {
  const [first, ...rest] = shape.points;
  const last = shape.points[shape.points.length - 1];
  ctx.strokeStyle = shape.tool === "eraser" ? "#ffffff" : shape.color;
  ctx.lineWidth = shape.tool === "eraser" ? shape.width * 4 : shape.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (shape.tool === "rectangle") {
    ctx.rect(first.x, first.y, last.x - first.x, last.y - first.y);
  } else {
    ctx.moveTo(first.x, first.y);
    const points = shape.tool === "line" ? [last] : rest;
    points.forEach((p) => ctx.lineTo(p.x, p.y));
  }
  ctx.stroke();
}

export default function Board({ socket, room, history }) {
  const canvasRef = useRef(null);
  const shapes = useRef(history); // every shape on the board
  const current = useRef(null);   // the shape I am drawing right now
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#111111");
  const [width, setWidth] = useState(4);

  function redraw() {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    shapes.current.forEach((s) => drawShape(ctx, s));
  }

  function addPoint(id, point) {
    const shape = shapes.current.find((s) => s.id === id);
    if (!shape) return;
    if (shape.tool === "pen" || shape.tool === "eraser") shape.points.push(point);
    else shape.points[1] = point;
    redraw();
  }

  // Listen for what other people do
  useEffect(() => {
    redraw();
    const onStart = (shape) => { shapes.current.push(shape); redraw(); };
    const onUpdate = ({ id, point }) => addPoint(id, point);
    const onClear = () => { shapes.current = []; current.current = null; redraw(); };
    socket.on("shape:start", onStart);
    socket.on("shape:update", onUpdate);
    socket.on("clear", onClear);
    return () => {
      socket.off("shape:start", onStart);
      socket.off("shape:update", onUpdate);
      socket.off("clear", onClear);
    };
  }, [socket]);

  // Convert a screen position into a canvas position
  function position(e) {
    const box = canvasRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) * canvasRef.current.width) / box.width,
      y: ((e.clientY - box.top) * canvasRef.current.height) / box.height,
    };
  }

  function start(e) {
    e.target.setPointerCapture(e.pointerId);
    const id = Date.now() + "-" + Math.random();
    const shape = { id, tool, color, width, points: [position(e)] };
    socket.emit("shape:start", shape);
    shapes.current.push(shape);
    current.current = id;
    redraw();
  }

  function move(e) {
    if (!current.current) return;
    const point = position(e);
    addPoint(current.current, point);
    socket.emit("shape:update", { id: current.current, point });
  }

  const stop = () => (current.current = null);

  function exportImage() {
    const link = document.createElement("a");
    link.download = room + ".png";
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="board">
      <div className="toolbar">
        <strong>Room: {room}</strong>
        {TOOLS.map((t) => (
          <button key={t} className={t === tool ? "active" : ""} onClick={() => setTool(t)}>{t}</button>
        ))}
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        <input type="range" min="1" max="20" value={width} onChange={(e) => setWidth(Number(e.target.value))} />
        <button onClick={() => socket.emit("clear")}>Clear</button>
        <button onClick={exportImage}>Export PNG</button>
      </div>
      <canvas ref={canvasRef} width="1200" height="700"
        onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} />
    </div>
  );
}
