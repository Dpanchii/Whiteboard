import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import Board from "./Board.jsx";

const socket = io(); // opens the live connection to the server

export default function App() {
  const [room, setRoom] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState(null); // null means "not joined yet"

  function join(event) {
    event.preventDefault(); // stop the page from reloading
    socket.emit("join", { room, password }, (reply) => {
      if (reply.ok) setHistory(reply.shapes);
      else setError(reply.error);
    });
  }

  // If the connection drops, go back to the join screen
  useEffect(() => {
    const lost = () => {
      setHistory(null);
      setError("Connection lost. Join again.");
    };
    socket.on("disconnect", lost);
    return () => socket.off("disconnect", lost);
  }, []);

  if (history) return <Board socket={socket} room={room} history={history} />;

  return (
    <form className="join" onSubmit={join}>
      <h1>Collaborative Whiteboard</h1>
      <input placeholder="Room name" value={room} onChange={(e) => setRoom(e.target.value)} />
      <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button>Create or join room</button>
      <p>{error}</p>
    </form>
  );
}
