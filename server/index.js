const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

let rooms = {};

io.on("connection", (socket) => {
  console.log("Usuario conectado:", socket.id);

  socket.on("join-room", (roomId) => {

    if (!rooms[roomId]) rooms[roomId] = [];

    // 🔥 LIMITE (puedes subirlo a 6)
    if (rooms[roomId].length >= 6) {
      socket.emit("room-full");
      return;
    }

    rooms[roomId].push(socket.id);
    socket.join(roomId);

    // 🔥 enviar lista de usuarios al nuevo
    socket.emit("all-users", rooms[roomId]);

    // 🔥 avisar a los demás
    socket.to(roomId).emit("user-connected", socket.id);

    socket.on("disconnect", () => {
      rooms[roomId] = rooms[roomId].filter(id => id !== socket.id);
      socket.to(roomId).emit("user-disconnected", socket.id);
    });
  });

  // WEBRTC
  socket.on("offer", (data) => {
    socket.to(data.to).emit("offer", {
      offer: data.offer,
      from: socket.id
    });
  });

  socket.on("answer", (data) => {
    socket.to(data.to).emit("answer", {
      answer: data.answer,
      from: socket.id
    });
  });

  socket.on("ice-candidate", (data) => {
    socket.to(data.to).emit("ice-candidate", {
      candidate: data.candidate,
      from: socket.id
    });
  });

  // CHAT
  socket.on("chat-message", (data) => {
    io.to(data.room).emit("chat-message", {
      message: data.message,
      id: socket.id
    });
  });

});

app.use(express.static("public"));

server.listen(3000, () => {
  console.log("Servidor listo en http://localhost:3000");
});