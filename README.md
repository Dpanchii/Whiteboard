# Collaborative Whiteboard

Real-time shared drawing board built with React, Node.js and Socket.io.

## Features
- Password-protected rooms
- Pen, eraser, line and rectangle, with colour and thickness
- Live synchronisation, including for people who join late
- Export the board as PNG

## Run
    npm install
    npm run build
    npm start
Open http://localhost:3001

## Known limits
Boards are kept in server memory and are lost on restart. There is no undo or user accounts.
