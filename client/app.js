const socket = io("http://localhost:3000");

let localStream;
let peers = {};
let selectedMode = null;

let videoEnabled = true;
let audioEnabled = true;

// ELEMENTOS
const audioBtn = document.getElementById("audioMode");
const videoBtn = document.getElementById("videoMode");
const lobby = document.getElementById("lobby");

const camBtn = document.getElementById("camera");
const micBtn = document.getElementById("mic");
const endBtn = document.getElementById("end");

// MODOS
audioBtn.onclick = () => {
  selectedMode = "audio";
  startCall();
};

videoBtn.onclick = () => {
  selectedMode = "video";
  startCall();
};

// INICIAR
async function startCall() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });

    document.getElementById("localVideo").srcObject = localStream;

    // 🔥 si entra en audio → cámara apagada
    if (selectedMode === "audio") {
      const videoTrack = localStream.getVideoTracks()[0];
      videoTrack.enabled = false;
      videoEnabled = false;

      camBtn.classList.add("off");
    }

    lobby.style.display = "none";

    socket.emit("join-room", "global");

  } catch (err) {
    alert("Error con cámara/mic");
  }
}

// CONEXIONES
socket.on("all-users", users => {
  users.forEach(userId => {
    if (userId !== socket.id && !peers[userId]) {
      createOffer(userId);
    }
  });
});

async function createOffer(userId) {
  const peer = createPeer(userId);

  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);

  socket.emit("offer", { to: userId, offer });
}

socket.on("offer", async (data) => {
  const peer = createPeer(data.from);

  await peer.setRemoteDescription(new RTCSessionDescription(data.offer));

  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);

  socket.emit("answer", { to: data.from, answer });
});

socket.on("answer", async (data) => {
  if (peers[data.from]) {
    await peers[data.from].setRemoteDescription(
      new RTCSessionDescription(data.answer)
    );
  }
});

socket.on("ice-candidate", async (data) => {
  if (peers[data.from]) {
    await peers[data.from].addIceCandidate(data.candidate);
  }
});

// CREAR PEER
function createPeer(userId) {
  const peer = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
  });

  localStream.getTracks().forEach(track => {
    peer.addTrack(track, localStream);
  });

  peer.ontrack = event => {
    let existing = document.getElementById(userId);

    if (!existing) {
      const wrapper = document.createElement("div");
      wrapper.className = "video-wrapper";
      wrapper.id = "wrap-" + userId;

      const video = document.createElement("video");
      video.id = userId;
      video.autoplay = true;

      const label = document.createElement("span");
      label.className = "label";
      label.textContent = "Usuario";

      wrapper.appendChild(video);
      wrapper.appendChild(label);

      document.getElementById("remoteVideos").appendChild(wrapper);

      existing = video;
    }

    existing.srcObject = event.streams[0];
  };

  peer.onicecandidate = event => {
    if (event.candidate) {
      socket.emit("ice-candidate", {
        to: userId,
        candidate: event.candidate
      });
    }
  };

  peers[userId] = peer;
  return peer;
}

// SALIDA
socket.on("user-disconnected", userId => {
  if (peers[userId]) {
    peers[userId].close();
    delete peers[userId];
  }

  const el = document.getElementById("wrap-" + userId);
  if (el) el.remove();
});

// BOTONES
camBtn.onclick = () => {
  if (!localStream) return;

  const track = localStream.getVideoTracks()[0];

  videoEnabled = !videoEnabled;
  track.enabled = videoEnabled;

  camBtn.classList.toggle("off");

  document.getElementById("localVideo").style.display =
    videoEnabled ? "block" : "none";
};

micBtn.onclick = () => {
  if (!localStream) return;

  const track = localStream.getAudioTracks()[0];

  audioEnabled = !audioEnabled;
  track.enabled = audioEnabled;

  micBtn.classList.toggle("off");
};

endBtn.onclick = () => {
  localStream.getTracks().forEach(t => t.stop());
  location.reload();
};