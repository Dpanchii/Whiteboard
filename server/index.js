import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const app = express();
app.use(express.static("client/dist")); // sends the built React page to browsers
const httpServer = createServer(app);
const io = new Server(httpServer);

// All rooms live in memory. They are lost when the server restarts.
const rooms = new Map(); // name -> { salt, hash, shapes }

const hashPassword = (password, salt) => scryptSync(password, salt, 32);
const isPoint = (p) => Number.isFinite(p?.x) && Number.isFinite(p?.y);

io.on("connection", (socket) => {
  // 1. Join a room. The first person to use a name creates it.
  socket.on("join", (data, reply) => {
    if (typeof reply !== "function") return;
    const name = String(data?.room ?? "").trim();
    const password = String(data?.password ?? "");
    if (!name || !password) return reply({ ok: false, error: "Enter a room and password" });

    let room = rooms.get(name);
    if (!room) {
      const salt = randomBytes(16);
      room = { salt, hash: hashPassword(password, salt), shapes: [] };
      rooms.set(name, room);
    } else if (!timingSafeEqual(room.hash, hashPassword(password, room.salt))) {
      return reply({ ok: false, error: "Wrong password" });
    }

    if (socket.data.room) socket.leave(socket.data.room);
    socket.data.room = name;
    socket.join(name);
    reply({ ok: true, shapes: room.shapes }); // late joiners get the history
  });

  // Only people who passed "join" have a room, so only they can draw.
  const currentRoom = () => rooms.get(socket.data.room);

  // 2. Someone starts a shape
  socket.on("shape:start", (shape) => {
    const room = currentRoom();
    if (!room || !shape?.id || !Array.isArray(shape.points) || !shape.points.every(isPoint)) return;
    room.shapes.push(shape);
    socket.to(socket.data.room).emit("shape:start", shape);
  });

  // 3. The shape grows as the mouse moves
  socket.on("shape:update", (data) => {
    const room = currentRoom();
    if (!room || !isPoint(data?.point)) return;
    const shape = room.shapes.find((s) => s.id === data.id);
    if (!shape) return;
    if (shape.tool === "pen" || shape.tool === "eraser") shape.points.push(data.point);
    else shape.points[1] = data.point; // line and rectangle only move their end
    socket.to(socket.data.room).emit("shape:update", data);
  });

  socket.on("clear", () => {
    const room = currentRoom();
    if (!room) return;
    room.shapes = [];
    io.to(socket.data.room).emit("clear");
  });
});

const port = process.env.PORT || 3001;
httpServer.listen(port, () => console.log("Server running on port " + port));
