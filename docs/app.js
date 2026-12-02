// Rduo — WebRTC Video Conferencing App
// Uses PeerJS for signaling and WebRTC for peer-to-peer media

// ============ State ============
const meetingState = {
  isActive: false,
  isMuted: false,
  isCameraOff: false,
  isScreenSharing: false,
  participants: [],   // { id, name, isMuted, isCameraOff, stream, peer, conn }
  chatMessages: [],
  meetingId: null,
  userName: null,
  startTime: null,
  timerInterval: null,
  peer: null,         // PeerJS instance
  localStream: null,
  screenStream: null,
  isHost: false,
  unreadCount: 0,
  viewMode: 'gallery'
};

const joinPreviewState = {
  isMuted: false,
  isCameraOff: false,
  stream: null
};

let pendingScreenShare = false;

// ============ Icons ============
const ICONS = {
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>',
  micOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 5.12 2.12"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line><path d="M1 1l22 22"></path></svg>',
  video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 7l-7 5 7 5V7z"></path><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>',
  videoOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 1l22 22"></path><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56"></path></svg>'
};

// ============ Init ============
document.addEventListener('DOMContentLoaded', function () {
  const dateInput = document.getElementById('meetingDate');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
  wireNav();
  wireJoinInputHelpers();

  const params = new URLSearchParams(window.location.search);
  const invitedId = params.get('meeting');
  if (invitedId && document.getElementById('joinModal')) {
    const meetingIdInput = document.getElementById('joinMeetingId') || document.getElementById('meetingId');
    if (meetingIdInput) meetingIdInput.value = extractMeetingId(invitedId);
    showJoinScreen();
  }
});

// ============ Navigation ============
function wireNav() {
  document.querySelectorAll('.nav-button[data-menu]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const item = btn.closest('.nav-item');
      const wasOpen = item.classList.contains('open');
      document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('open'));
      if (!wasOpen) { item.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); } else { btn.setAttribute('aria-expanded', 'false'); }
    });
    btn.addEventListener('mouseenter', () => {
      const item = btn.closest('.nav-item');
      document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('open'));
      item.classList.add('open');
    });
  });
  document.querySelectorAll('.mega-menu').forEach((menu) => {
    menu.addEventListener('mouseenter', () => {
      const item = menu.closest('.nav-item');
      document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('open'));
      item.classList.add('open');
    });
    menu.addEventListener('click', (e) => e.stopPropagation());
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.nav-item')) {
      document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('open'));
    }
  });

  // Search panel
  const searchButtons = document.querySelectorAll('.search-button');
  const searchPanel = document.getElementById('search-panel');
  const meetButton = document.querySelector('.meet-button');
  const meetPanel = document.getElementById('meet-panel');
  const menuToggle = document.querySelector('.mobile-menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');

  function closeHeaderDrawers(except) {
    if (except !== 'search' && searchPanel) {
      searchPanel.classList.remove('active');
      searchButtons.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    }
    if (except !== 'meet' && meetPanel) {
      meetPanel.classList.remove('active');
      if (meetButton) meetButton.setAttribute('aria-expanded', 'false');
    }
    if (except !== 'mobile' && mobileNav) {
      mobileNav.classList.remove('active');
      if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    }
  }

  document.querySelectorAll('.search-button, .search-close').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (!searchPanel) return;
      const willOpen = btn.classList.contains('search-close') ? false : !searchPanel.classList.contains('active');
      closeHeaderDrawers('search');
      searchPanel.classList.toggle('active', willOpen);
      searchButtons.forEach((b) => b.setAttribute('aria-expanded', willOpen ? 'true' : 'false'));
      if (willOpen) {
        const input = searchPanel.querySelector('.search-input');
        if (input) setTimeout(() => input.focus(), 20);
      }
    });
  });

  if (meetButton && meetPanel) {
    meetButton.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const willOpen = !meetPanel.classList.contains('active');
      closeHeaderDrawers('meet');
      meetPanel.classList.toggle('active', willOpen);
      meetButton.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  }

  // Mobile menu
  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const willOpen = !mobileNav.classList.contains('active');
      closeHeaderDrawers('mobile');
      mobileNav.classList.toggle('active', willOpen);
      menuToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  }
  document.querySelectorAll('.mobile-nav-toggle').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const key = btn.getAttribute('data-mobile');
      const target = key ? document.getElementById('mobile-' + key) : null;
      if (target) {
        target.classList.toggle('active');
        btn.setAttribute('aria-expanded', target.classList.contains('active') ? 'true' : 'false');
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.header')) {
      closeHeaderDrawers();
    }
  });
}

// ============ Toast ============
function showToast(message, duration = 3000) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), duration);
}

// ============ Home Actions ============
function extractMeetingId(raw) {
  const trimmed = (raw || '').trim();
  const matchUrl = trimmed.match(/[?&]meeting=([0-9\s-]{9,18})/i);
  const candidate = matchUrl ? matchUrl[1] : trimmed;
  const digits = candidate.replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7, 11)}`;
  }
  if (digits.length === 9) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
  }
  return trimmed;
}

function wireJoinInputHelpers() {
  const idInput = document.getElementById('meetingId');
  if (idInput) {
    idInput.addEventListener('paste', (e) => {
      const pasted = (e.clipboardData || window.clipboardData)?.getData('text');
      if (pasted && (pasted.includes('meeting=') || /\d{9}/.test(pasted.replace(/\D/g, '')))) {
        e.preventDefault();
        idInput.value = extractMeetingId(pasted);
      }
    });
  }
  const nameInput = document.getElementById('userName');
  const avatar = document.getElementById('joinPreviewAvatar');
  if (nameInput && avatar) {
    nameInput.addEventListener('input', () => {
      const val = nameInput.value.trim();
      avatar.textContent = val ? initials(val) : 'Y';
    });
  }
}

function showJoinScreen() {
  const modal = document.getElementById('joinModal');
  if (!modal) return;
  const idErr = document.getElementById('joinIdError');
  const nameErr = document.getElementById('joinNameError');
  if (idErr) idErr.textContent = '';
  if (nameErr) nameErr.textContent = '';
  const nameInput = document.getElementById('userName');
  const savedName = localStorage.getItem('rduo_user_name');
  if (nameInput && savedName && !nameInput.value) {
    nameInput.value = savedName;
  }
  const avatar = document.getElementById('joinPreviewAvatar');
  if (avatar && nameInput) {
    avatar.textContent = nameInput.value.trim() ? initials(nameInput.value.trim()) : 'Y';
  }
  modal.classList.add('active');
}

function toggleJoinPreviewMic() {
  joinPreviewState.isMuted = !joinPreviewState.isMuted;
  const btn = document.getElementById('joinMicToggle');
  if (btn) {
    btn.classList.toggle('off', joinPreviewState.isMuted);
    btn.classList.toggle('active', !joinPreviewState.isMuted);
    btn.setAttribute('aria-pressed', String(!joinPreviewState.isMuted));
    btn.textContent = joinPreviewState.isMuted ? 'Mic Off' : 'Mic On';
  }
}

function toggleJoinPreviewCam() {
  joinPreviewState.isCameraOff = !joinPreviewState.isCameraOff;
  const btn = document.getElementById('joinCamToggle');
  const video = document.getElementById('joinPreviewVideo');
  const avatar = document.getElementById('joinPreviewAvatar');
  if (btn) {
    btn.classList.toggle('off', joinPreviewState.isCameraOff);
    btn.classList.toggle('active', !joinPreviewState.isCameraOff);
    btn.setAttribute('aria-pressed', String(!joinPreviewState.isCameraOff));
    btn.textContent = joinPreviewState.isCameraOff ? 'Camera Off' : 'Camera On';
  }
  if (video && avatar) {
    if (joinPreviewState.isCameraOff) {
      video.classList.remove('active');
      avatar.style.display = 'flex';
    } else if (joinPreviewState.stream) {
      video.classList.add('active');
      avatar.style.display = 'none';
    }
  }
}

function showScheduleScreen() {
  const modal = document.getElementById('scheduleModal');
  if (modal) modal.classList.add('active');
}

function showStartModal(videoOn) {
  const modal = document.getElementById('startModal');
  if (!modal) return;
  const checkbox = document.getElementById('startVideo');
  if (checkbox) checkbox.checked = !!videoOn;
  const err = document.getElementById('startNameError');
  if (err) err.textContent = '';
  const input = document.getElementById('startName');
  const savedName = localStorage.getItem('rduo_user_name');
  if (input && (!input.value || input.value === 'Host') && savedName) {
    input.value = savedName;
  }
  modal.classList.add('active');
  if (input) setTimeout(() => input.focus(), 50);
}

function shareScreenFromHome() {
  pendingScreenShare = true;
  showStartModal(true);
}

// ============ Meeting ID & CSPRNG ============
function secureRandomDigits(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    const digit = i === 0 ? (1 + (bytes[i] % 9)) : (bytes[i] % 10);
    out += String(digit);
  }
  return out;
}

function secureRandomHex(byteLength) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateMeetingId() {
  const d = secureRandomDigits(11);
  return `${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7, 11)}`;
}

function meetingIdToPeerId(meetingId) {
  return 'Rduo-' + String(meetingId || '').replace(/\s/g, '');
}

function applyLocalMediaTrackStates(stream) {
  if (!stream) return;
  stream.getAudioTracks().forEach((track) => {
    track.enabled = !meetingState.isMuted;
  });
  stream.getVideoTracks().forEach((track) => {
    track.enabled = !meetingState.isCameraOff;
  });
}

function sanitizeParticipantName(name, fallback = 'Participant') {
  const clean = String(name || '').trim();
  return clean || fallback;
}

// ============ Get Media ============
async function getLocalMedia(videoOn) {
  try {
    const constraints = {
      audio: true,
      video: videoOn ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return stream;
  } catch (err) {
    console.warn('Media access denied, trying audio only:', err);
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch (e2) {
      console.warn('Audio also denied:', e2);
      return null;
    }
  }
}

// ============ Start Meeting ============
async function startMeeting(event) {
  if (event) event.preventDefault();
  const nameInput = document.getElementById('startName');
  const name = (nameInput || {}).value;
  const video = (document.getElementById('startVideo') || {}).checked;
  const err = document.getElementById('startNameError');
  if (!name || !name.trim()) {
    if (err) err.textContent = 'Please enter your name to start the meeting.';
    if (nameInput) nameInput.focus();
    return;
  }
  if (err) err.textContent = '';
  localStorage.setItem('rduo_user_name', name.trim());
  closeModal('startModal');
  meetingState.userName = name.trim();
  meetingState.meetingId = generateMeetingId();
  meetingState.isCameraOff = !video;
  meetingState.isMuted = false;
  meetingState.isScreenSharing = false;
  meetingState.isHost = true;

  showToast('Starting meeting...', 2000);
  await initPeerAsHost();
  enterMeeting();

  if (pendingScreenShare) {
    pendingScreenShare = false;
    if (!meetingState.isScreenSharing) toggleScreenShare();
  }
}

// ============ Join Meeting ============
async function joinMeeting(event) {
  event.preventDefault();
  const idInput = document.getElementById('meetingId');
  const nameInput = document.getElementById('userName');
  const idErr = document.getElementById('joinIdError');
  const nameErr = document.getElementById('joinNameError');
  const rawId = extractMeetingId(idInput ? idInput.value : '');
  const userName = (nameInput ? nameInput.value : '').trim();

  if (idErr) idErr.textContent = '';
  if (nameErr) nameErr.textContent = '';

  let hasError = false;
  if (!rawId) {
    if (idErr) idErr.textContent = 'Please enter a valid meeting ID or invite link.';
    hasError = true;
  }
  if (!userName) {
    if (nameErr) nameErr.textContent = 'Please enter your name.';
    hasError = true;
  }
  if (hasError) return;

  const remember = document.getElementById('rememberName');
  if (remember && remember.checked) {
    localStorage.setItem('rduo_user_name', userName);
  } else {
    localStorage.removeItem('rduo_user_name');
  }

  meetingState.meetingId = rawId;
  meetingState.userName = userName;
  meetingState.isCameraOff = joinPreviewState.isCameraOff;
  meetingState.isMuted = joinPreviewState.isMuted;
  meetingState.isScreenSharing = false;
  meetingState.isHost = false;
  closeModal('joinModal');

  showToast('Connecting to meeting...', 2000);
  await initPeerAsGuest();
  enterMeeting();
}

// ============ Schedule Meeting ============
function scheduleMeeting(event) {
  event.preventDefault();
  const topic = document.getElementById('meetingTopic').value.trim();
  const date = document.getElementById('meetingDate').value;
  const time = document.getElementById('meetingTime').value;

  if (!topic || !date || !time) {
    showToast('Please fill in all meeting details.');
    return;
  }

  const mid = generateMeetingId();
  closeModal('scheduleModal');
  showToast(`Meeting scheduled: "${topic}" — ID: ${mid}`, 5000);
}

// ============ PeerJS: Host ============
async function initPeerAsHost() {
  const peerId = meetingIdToPeerId(meetingState.meetingId);
  meetingState.peer = new Peer(peerId, {
    debug: 1,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' }
      ]
    }
  });

  meetingState.peer.on('open', (id) => {
    console.log('Host peer open:', id);
    showToast('Meeting room ready. Share ID: ' + meetingState.meetingId, 4000);
  });

  meetingState.peer.on('call', async (call) => {
    // Get local media if not already
    if (!meetingState.localStream) {
      meetingState.localStream = await getLocalMedia(!meetingState.isCameraOff);
    }
    applyLocalMediaTrackStates(meetingState.localStream);
    call.answer(meetingState.localStream);
    handleCall(call);
  });

  meetingState.peer.on('connection', (conn) => {
    handleConnection(conn);
  });

  meetingState.peer.on('error', (err) => {
    console.error('Peer error:', err);
    if (err.type === 'unavailable-id') {
      showToast('Meeting ID already in use. Try starting a new meeting.', 4000);
    } else {
      showToast('Connection error: ' + err.type, 3000);
    }
  });
}

// ============ PeerJS: Guest ============
async function initPeerAsGuest() {
  const peerId = 'Rduo-guest-' + secureRandomHex(8);
  meetingState.peer = new Peer(peerId, {
    debug: 1,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' }
      ]
    }
  });

  meetingState.peer.on('open', async (id) => {
    console.log('Guest peer open:', id);
    const hostPeerId = meetingIdToPeerId(meetingState.meetingId);

    // Get local media and apply pre-join mute/camera state before transmitting
    meetingState.localStream = await getLocalMedia(!meetingState.isCameraOff);
    applyLocalMediaTrackStates(meetingState.localStream);

    // Call the host
    const call = meetingState.peer.call(hostPeerId, meetingState.localStream, {
      metadata: { userName: meetingState.userName }
    });
    handleCall(call);

    // Also open a data connection for chat
    const conn = meetingState.peer.connect(hostPeerId, { reliable: true });
    handleConnection(conn);
  });

  meetingState.peer.on('call', async (call) => {
    if (!meetingState.localStream) {
      meetingState.localStream = await getLocalMedia(!meetingState.isCameraOff);
    }
    applyLocalMediaTrackStates(meetingState.localStream);
    call.answer(meetingState.localStream);
    handleCall(call);
  });

  meetingState.peer.on('connection', (conn) => {
    handleConnection(conn);
  });

  meetingState.peer.on('error', (err) => {
    console.error('Peer error:', err);
    if (err.type === 'peer-unavailable') {
      showToast('Meeting not found. Check the ID and try again.', 4000);
    } else {
      showToast('Connection error: ' + err.type, 3000);
    }
  });
}

// ============ Handle Call ============
function handleCall(call) {
  const remotePeerId = call.peer;
  const remoteName = sanitizeParticipantName(call.metadata && call.metadata.userName);

  // Add participant
  const participant = {
    id: remotePeerId,
    name: remoteName,
    isMuted: false,
    isCameraOff: false,
    stream: null,
    call: call
  };

  // Check if participant already exists
  const existingIdx = meetingState.participants.findIndex(p => p.id === remotePeerId);
  if (existingIdx >= 0) {
    meetingState.participants[existingIdx].call = call;
    meetingState.participants[existingIdx].name = remoteName;
  } else {
    meetingState.participants.push(participant);
  }

  call.on('stream', (stream) => {
    console.log('Received stream from', remotePeerId);
    const idx = meetingState.participants.findIndex(p => p.id === remotePeerId);
    if (idx >= 0) {
      meetingState.participants[idx].stream = stream;
    }
    renderVideoGrid();
    renderParticipants();
  });

  call.on('close', () => {
    console.log('Call closed with', remotePeerId);
    meetingState.participants = meetingState.participants.filter(p => p.id !== remotePeerId);
    renderVideoGrid();
    renderParticipants();
    addChatMessage('System', `${remoteName} left the meeting`, true);
  });

  call.on('error', (err) => {
    console.error('Call error:', err);
  });
}

// ============ Handle Data Connection ============
function handleConnection(conn) {
  const remotePeerId = conn.peer;

  conn.on('open', () => {
    console.log('Data connection open with', remotePeerId);
    // Send our info
    conn.send({
      type: 'intro',
      userName: meetingState.userName,
      isMuted: meetingState.isMuted,
      isCameraOff: meetingState.isCameraOff
    });
  });

  conn.on('data', (data) => {
    handleDataMessage(data, remotePeerId, conn);
  });

  conn.on('close', () => {
    console.log('Data connection closed with', remotePeerId);
  });

  // Store connection on participant
  const idx = meetingState.participants.findIndex(p => p.id === remotePeerId);
  if (idx >= 0) {
    meetingState.participants[idx].conn = conn;
  }
}

// ============ Handle Data Messages ============
function handleDataMessage(data, fromPeerId, conn) {
  if (!data || !data.type) return;

  switch (data.type) {
    case 'intro': {
      const safeName = sanitizeParticipantName(data.userName);
      const idx = meetingState.participants.findIndex(p => p.id === fromPeerId);
      if (idx >= 0) {
        meetingState.participants[idx].name = safeName;
        meetingState.participants[idx].conn = conn;
        meetingState.participants[idx].isMuted = !!data.isMuted;
        meetingState.participants[idx].isCameraOff = !!data.isCameraOff;
      } else {
        meetingState.participants.push({
          id: fromPeerId,
          name: safeName,
          isMuted: !!data.isMuted,
          isCameraOff: !!data.isCameraOff,
          stream: null,
          conn: conn
        });
      }
      addChatMessage('System', `${safeName} joined the meeting`, true);
      renderParticipants();
      renderVideoGrid();

      // If we're the host, broadcast participant list and active guest peer IDs to all
      if (meetingState.isHost) {
        broadcastParticipantList();
        broadcastPeerList();
      }
      break;
    }
    case 'chat': {
      addChatMessage(data.sender, data.text);
      // If host, relay to others
      if (meetingState.isHost) {
        broadcastToAll({ type: 'chat', sender: data.sender, text: data.text }, fromPeerId);
      }
      break;
    }
    case 'mute-change': {
      const idx = meetingState.participants.findIndex(p => p.id === fromPeerId);
      if (idx >= 0) {
        meetingState.participants[idx].isMuted = data.isMuted;
        renderParticipants();
        renderVideoGrid();
      }
      break;
    }
    case 'camera-change': {
      const idx = meetingState.participants.findIndex(p => p.id === fromPeerId);
      if (idx >= 0) {
        meetingState.participants[idx].isCameraOff = data.isCameraOff;
        renderParticipants();
        renderVideoGrid();
      }
      break;
    }
    case 'leave': {
      meetingState.participants = meetingState.participants.filter(p => p.id !== fromPeerId);
      addChatMessage('System', `${sanitizeParticipantName(data.userName)} left the meeting`, true);
      renderVideoGrid();
      renderParticipants();
      break;
    }
    case 'participant-list': {
      // Merge participant info from host
      if (!meetingState.isHost && Array.isArray(data.participants)) {
        data.participants.forEach(p => {
          if (!p || p.id === meetingState.peer.id) return; // skip self
          const safeName = sanitizeParticipantName(p.name);
          const idx = meetingState.participants.findIndex(ep => ep.id === p.id);
          if (idx >= 0) {
            meetingState.participants[idx].name = safeName;
            meetingState.participants[idx].isMuted = !!p.isMuted;
            meetingState.participants[idx].isCameraOff = !!p.isCameraOff;
          } else {
            meetingState.participants.push({
              id: p.id,
              name: safeName,
              isMuted: !!p.isMuted,
              isCameraOff: !!p.isCameraOff,
              stream: null,
              conn: null
            });
          }
        });
        renderParticipants();
        renderVideoGrid();
      }
      break;
    }
    case 'peer-list': {
      // Connect to peers with a lexicographically greater peerId to avoid duplicate calls
      if (!meetingState.isHost && meetingState.peer && Array.isArray(data.peers)) {
        const selfId = meetingState.peer.id;
        data.peers.forEach((remoteId) => {
          if (!remoteId || remoteId === selfId || remoteId <= selfId) return;
          const existing = meetingState.participants.find(p => p.id === remoteId);
          if (existing && (existing.call || existing.conn)) return;

          applyLocalMediaTrackStates(meetingState.localStream);
          const call = meetingState.peer.call(remoteId, meetingState.localStream, {
            metadata: { userName: meetingState.userName }
          });
          if (call) handleCall(call);

          const peerConn = meetingState.peer.connect(remoteId, { reliable: true });
          if (peerConn) handleConnection(peerConn);
        });
      }
      break;
    }
    case 'hand': {
      const idx = meetingState.participants.findIndex(p => p.id === fromPeerId);
      if (idx >= 0) {
        meetingState.participants[idx].handRaised = !!data.raised;
        renderParticipants();
        renderVideoGrid();
      }
      if (meetingState.isHost) {
        broadcastToAll({ type: 'hand', userName: sanitizeParticipantName(data.userName), raised: !!data.raised }, fromPeerId);
      }
      break;
    }
    case 'reaction': {
      const safeName = sanitizeParticipantName(data.userName);
      const emoji = String(data.emoji || '').slice(0, 8);
      const idx = meetingState.participants.findIndex(p => p.id === fromPeerId);
      if (idx >= 0) {
        meetingState.participants[idx].reaction = emoji;
        renderVideoGrid();
        setTimeout(() => {
          const p = meetingState.participants.find(x => x.id === fromPeerId);
          if (p && p.reaction === emoji) {
            p.reaction = '';
            renderVideoGrid();
          }
        }, 3500);
      }
      if (emoji) showToast(`${safeName} reacted ${emoji}`, 2200);
      if (meetingState.isHost) {
        broadcastToAll({ type: 'reaction', userName: safeName, emoji }, fromPeerId);
      }
      break;
    }
  }
}

// ============ Broadcast Helpers ============
function broadcastToAll(data, excludePeerId) {
  meetingState.participants.forEach(p => {
    if (p.conn && p.id !== excludePeerId && p.conn.open) {
      p.conn.send(data);
    }
  });
}

function broadcastParticipantList() {
  const list = meetingState.participants.map(p => ({
    id: p.id,
    name: p.name,
    isMuted: p.isMuted,
    isCameraOff: p.isCameraOff
  }));
  broadcastToAll({ type: 'participant-list', participants: list });
}

function broadcastPeerList() {
  const peers = meetingState.participants
    .filter(p => !p.isSelf && p.id)
    .map(p => p.id);
  broadcastToAll({ type: 'peer-list', peers });
}

function broadcastStateChange(type, data) {
  const msg = { type, ...data };
  meetingState.participants.forEach(p => {
    if (p.conn && p.conn.open) {
      p.conn.send(msg);
    }
  });
}

// ============ Enter Meeting ============
function enterMeeting() {
  meetingState.isActive = true;

  // Add self as first participant
  meetingState.participants = [
    {
      id: meetingState.peer ? meetingState.peer.id : 'self',
      name: meetingState.userName,
      isMuted: meetingState.isMuted,
      isCameraOff: meetingState.isCameraOff,
      stream: meetingState.localStream,
      isSelf: true
    }
  ];
  meetingState.chatMessages = [];
  meetingState.startTime = Date.now();

  const screen = document.getElementById('meetingScreen');
  if (screen) screen.classList.add('active');
  document.body.classList.add('meeting-active');

  document.getElementById('meetingTitle').textContent = `Rduo Meeting`;
  document.getElementById('meetingIdDisplay').textContent = meetingState.meetingId;

  updateMeetingTime();
  clearInterval(meetingState.timerInterval);
  meetingState.timerInterval = setInterval(updateMeetingTime, 1000);

  renderVideoGrid();
  renderParticipants();
  startActiveSpeakerMonitor();

  // Reset control states
  updateControlButtons();

  const chatPanel = document.getElementById('chatPanel');
  if (chatPanel) chatPanel.classList.remove('active');
  const participantsPanel = document.getElementById('participantsPanel');
  if (participantsPanel) participantsPanel.classList.remove('active');

  addChatMessage('System', 'Welcome to the meeting!', true);
  showToast('Joined meeting ' + meetingState.meetingId, 2500);
}

// ============ Leave Meeting ============
function leaveMeeting() {
  if (!meetingState.isActive) return;
  if (!confirm('Are you sure you want to leave the meeting?')) return;

  // Notify others
  broadcastStateChange('leave', { userName: meetingState.userName });

  // Close peer
  if (meetingState.peer) {
    meetingState.peer.destroy();
    meetingState.peer = null;
  }

  // Stop all media tracks
  if (meetingState.localStream) {
    meetingState.localStream.getTracks().forEach(t => t.stop());
    meetingState.localStream = null;
  }
  if (meetingState.screenStream) {
    meetingState.screenStream.getTracks().forEach(t => t.stop());
    meetingState.screenStream = null;
  }

  clearInterval(meetingState.timerInterval);
  meetingState.timerInterval = null;
  stopActiveSpeakerMonitor();
  meetingState.isActive = false;
  meetingState.isMuted = false;
  meetingState.isCameraOff = false;
  meetingState.isScreenSharing = false;
  meetingState.participants = [];
  meetingState.chatMessages = [];
  meetingState.userName = null;
  meetingState.meetingId = null;
  meetingState.isHost = false;

  const screen = document.getElementById('meetingScreen');
  if (screen) screen.classList.remove('active');
  document.body.classList.remove('meeting-active');
  const chatPanel = document.getElementById('chatPanel');
  if (chatPanel) chatPanel.classList.remove('active');
  const participantsPanel = document.getElementById('participantsPanel');
  if (participantsPanel) participantsPanel.classList.remove('active');

  updateControlButtons();
}

// ============ Meeting Controls ============
function toggleMute() {
  meetingState.isMuted = !meetingState.isMuted;

  // Actually mute/unmute audio tracks
  if (meetingState.localStream) {
    meetingState.localStream.getAudioTracks().forEach(track => {
      track.enabled = !meetingState.isMuted;
    });
  }

  const self = meetingState.participants.find(p => p.isSelf);
  if (self) self.isMuted = meetingState.isMuted;

  broadcastStateChange('mute-change', { isMuted: meetingState.isMuted });
  updateControlButtons();
  renderVideoGrid();
  renderParticipants();
  startActiveSpeakerMonitor();
}

function toggleCamera() {
  meetingState.isCameraOff = !meetingState.isCameraOff;

  // Actually enable/disable video tracks
  if (meetingState.localStream) {
    meetingState.localStream.getVideoTracks().forEach(track => {
      track.enabled = !meetingState.isCameraOff;
    });
  }

  const self = meetingState.participants.find(p => p.isSelf);
  if (self) self.isCameraOff = meetingState.isCameraOff;

  broadcastStateChange('camera-change', { isCameraOff: meetingState.isCameraOff });
  updateControlButtons();
  renderVideoGrid();
  renderParticipants();
  startActiveSpeakerMonitor();
}

function replaceOutboundVideoTrack(newTrack) {
  const seenCalls = new Set();
  const replaceOnCall = (callObj) => {
    if (!callObj || seenCalls.has(callObj) || !callObj.peerConnection) return;
    seenCalls.add(callObj);
    const senders = callObj.peerConnection.getSenders ? callObj.peerConnection.getSenders() : [];
    senders.forEach((sender) => {
      if (sender && sender.track && sender.track.kind === 'video') {
        sender.replaceTrack(newTrack || null).catch(() => {});
      }
    });
  };
  meetingState.participants.forEach((p) => replaceOnCall(p.call));
  if (meetingState.peer && meetingState.peer.calls) {
    Object.values(meetingState.peer.calls).forEach((list) => {
      if (Array.isArray(list)) list.forEach(replaceOnCall);
      else replaceOnCall(list);
    });
  }
}

async function toggleScreenShare() {
  if (!meetingState.isScreenSharing) {
    // Start screen share
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: false
      });
      meetingState.screenStream = screenStream;
      meetingState.isScreenSharing = true;

      const screenTrack = screenStream.getVideoTracks()[0];
      if (screenTrack) {
        replaceOutboundVideoTrack(screenTrack);
        screenTrack.onended = () => {
          const camTrack = meetingState.localStream ? (meetingState.localStream.getVideoTracks()[0] || null) : null;
          replaceOutboundVideoTrack(camTrack);
          meetingState.isScreenSharing = false;
          meetingState.screenStream = null;
          updateControlButtons();
          renderVideoGrid();
          addChatMessage('System', `${meetingState.userName} stopped screen sharing`, true);
        };
      }

      addChatMessage('System', `${meetingState.userName} started screen sharing`, true);
    } catch (err) {
      console.warn('Screen share cancelled:', err);
      return;
    }
  } else {
    // Stop screen share and restore camera track
    const camTrack = meetingState.localStream ? (meetingState.localStream.getVideoTracks()[0] || null) : null;
    replaceOutboundVideoTrack(camTrack);
    if (meetingState.screenStream) {
      meetingState.screenStream.getTracks().forEach(t => t.stop());
      meetingState.screenStream = null;
    }
    meetingState.isScreenSharing = false;
    addChatMessage('System', `${meetingState.userName} stopped screen sharing`, true);
  }

  updateControlButtons();
  renderVideoGrid();
}

function toggleReactionTray() {
  const tray = document.getElementById('reactionTray');
  const btn = document.getElementById('reactBtn');
  if (!tray) return;
  const willOpen = tray.hidden;
  tray.hidden = !willOpen;
  if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
}

function toggleRaiseHand() {
  const self = meetingState.participants.find(p => p.isSelf);
  if (!self) return;
  self.handRaised = !self.handRaised;
  const tray = document.getElementById('reactionTray');
  if (tray) tray.hidden = true;
  const btn = document.getElementById('reactBtn');
  if (btn) {
    btn.classList.toggle('active', self.handRaised);
    btn.setAttribute('aria-expanded', 'false');
  }
  broadcastStateChange('hand', { userName: meetingState.userName, raised: self.handRaised });
  showToast(self.handRaised ? 'Hand raised ✋' : 'Hand lowered', 2000);
  renderParticipants();
  renderVideoGrid();
}

function sendReaction(emoji) {
  const self = meetingState.participants.find(p => p.isSelf);
  if (self) {
    self.reaction = emoji;
    renderVideoGrid();
    setTimeout(() => {
      if (self.reaction === emoji) {
        self.reaction = '';
        renderVideoGrid();
      }
    }, 3500);
  }
  const tray = document.getElementById('reactionTray');
  if (tray) tray.hidden = true;
  const btn = document.getElementById('reactBtn');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  broadcastStateChange('reaction', { userName: meetingState.userName, emoji });
  showToast(`Reacted ${emoji}`, 1800);
}

let speakerMonitorTimer = null;
let speakerAudioCtx = null;
const speakerAnalysers = new Map();

function startActiveSpeakerMonitor() {
  stopActiveSpeakerMonitor();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    speakerAudioCtx = new AudioCtx();
  } catch (e) {
    return;
  }
  speakerMonitorTimer = setInterval(() => {
    if (!meetingState.isActive || !speakerAudioCtx) return;
    if (speakerAudioCtx.state === 'suspended') {
      speakerAudioCtx.resume().catch(() => {});
    }
    meetingState.participants.forEach((p) => {
      const tileId = 'tile-' + String(p.id || '').replace(/[^a-zA-Z0-9]/g, '_');
      const tileEl = document.getElementById(tileId);
      if (!tileEl) return;
      const stream = p.isSelf ? meetingState.localStream : p.stream;
      if (p.isMuted || !stream || !stream.getAudioTracks().length) {
        tileEl.classList.remove('speaking');
        return;
      }
      let entry = speakerAnalysers.get(p.id);
      if (!entry || entry.stream !== stream) {
        try {
          const src = speakerAudioCtx.createMediaStreamSource(stream);
          const analyser = speakerAudioCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          entry = { stream, analyser, data: new Uint8Array(analyser.frequencyBinCount) };
          speakerAnalysers.set(p.id, entry);
        } catch (e) {
          return;
        }
      }
      entry.analyser.getByteFrequencyData(entry.data);
      let sum = 0;
      for (let i = 0; i < entry.data.length; i++) sum += entry.data[i];
      const avg = sum / entry.data.length;
      tileEl.classList.toggle('speaking', avg > 18);
    });
  }, 200);
}

function stopActiveSpeakerMonitor() {
  if (speakerMonitorTimer) {
    clearInterval(speakerMonitorTimer);
    speakerMonitorTimer = null;
  }
  speakerAnalysers.clear();
  if (speakerAudioCtx) {
    speakerAudioCtx.close().catch(() => {});
    speakerAudioCtx = null;
  }
}

function toggleChat() {
  const chatPanel = document.getElementById('chatPanel');
  const participantsPanel = document.getElementById('participantsPanel');
  const chatBtn = document.getElementById('chatBtn');
  if (!chatPanel || !participantsPanel) return;
  participantsPanel.classList.remove('active');
  const participantsBtn = document.getElementById('participantsBtn');
  if (participantsBtn) participantsBtn.classList.remove('active');
  chatPanel.classList.toggle('active');
  const isOpen = chatPanel.classList.contains('active');
  if (chatBtn) chatBtn.classList.toggle('active', isOpen);
  if (isOpen) {
    meetingState.unreadCount = 0;
    updateUnreadBadge();
  }
}

function toggleParticipants() {
  const participantsPanel = document.getElementById('participantsPanel');
  const chatPanel = document.getElementById('chatPanel');
  const participantsBtn = document.getElementById('participantsBtn');
  if (!participantsPanel || !chatPanel) return;
  chatPanel.classList.remove('active');
  const chatBtn = document.getElementById('chatBtn');
  if (chatBtn) chatBtn.classList.remove('active');
  participantsPanel.classList.toggle('active');
  if (participantsBtn) participantsBtn.classList.toggle('active', participantsPanel.classList.contains('active'));
}

function copyInviteLink() {
  if (!meetingState.meetingId) return;
  const cleanId = meetingState.meetingId.replace(/\s/g, '');
  const inviteUrl = `${window.location.origin}${window.location.pathname}?meeting=${cleanId}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(inviteUrl).then(() => {
      showToast('Invite link copied!', 2500);
    }).catch(() => {
      showToast(`Invite ID: ${meetingState.meetingId}`, 3000);
    });
  } else {
    showToast(`Invite ID: ${meetingState.meetingId}`, 3000);
  }
}

function toggleViewMode() {
  meetingState.viewMode = meetingState.viewMode === 'gallery' ? 'speaker' : 'gallery';
  const grid = document.getElementById('videoGrid');
  const btn = document.getElementById('viewModeBtn');
  if (grid) grid.classList.toggle('speaker-view', meetingState.viewMode === 'speaker');
  if (btn) btn.textContent = meetingState.viewMode === 'speaker' ? 'Gallery View' : 'Speaker View';
}

function updateUnreadBadge() {
  const badge = document.getElementById('chatUnreadBadge');
  if (!badge) return;
  if (meetingState.unreadCount > 0) {
    badge.textContent = String(meetingState.unreadCount);
    badge.hidden = false;
  } else {
    badge.hidden = true;
  }
}

// ============ Update Control Buttons ============
function updateControlButtons() {
  const muteBtn = document.getElementById('muteBtn');
  if (muteBtn) {
    muteBtn.classList.toggle('active', !meetingState.isMuted);
    const icon = muteBtn.querySelector('.control-icon');
    const label = muteBtn.querySelector('.control-label');
    if (icon) icon.innerHTML = meetingState.isMuted ? ICONS.micOff : ICONS.mic;
    if (label) label.textContent = meetingState.isMuted ? 'Unmute' : 'Mute';
    muteBtn.setAttribute('aria-label', meetingState.isMuted ? 'Unmute microphone' : 'Mute microphone');
  }
  const cameraBtn = document.getElementById('cameraBtn');
  if (cameraBtn) {
    cameraBtn.classList.toggle('active', !meetingState.isCameraOff);
    const icon = cameraBtn.querySelector('.control-icon');
    const label = cameraBtn.querySelector('.control-label');
    if (icon) icon.innerHTML = meetingState.isCameraOff ? ICONS.videoOff : ICONS.video;
    if (label) label.textContent = meetingState.isCameraOff ? 'Start Video' : 'Video';
    cameraBtn.setAttribute('aria-label', meetingState.isCameraOff ? 'Start video' : 'Stop video');
  }
  const shareBtn = document.getElementById('screenShareBtn');
  if (shareBtn) {
    shareBtn.classList.toggle('active', meetingState.isScreenSharing);
    const label = shareBtn.querySelector('.control-label');
    if (label) label.textContent = meetingState.isScreenSharing ? 'Stop Share' : 'Share';
  }
  const chatBtn = document.getElementById('chatBtn');
  if (chatBtn && !document.getElementById('chatPanel').classList.contains('active')) {
    chatBtn.classList.remove('active');
  }
  const participantsBtn = document.getElementById('participantsBtn');
  if (participantsBtn && !document.getElementById('participantsPanel').classList.contains('active')) {
    participantsBtn.classList.remove('active');
  }
}

// ============ Chat ============
function sendChatMessage(event) {
  event.preventDefault();
  const input = document.getElementById('chatInput');
  const message = input.value.trim();
  if (!message) return;

  addChatMessage(meetingState.userName, message);

  // Send to all peers
  broadcastStateChange('chat', { sender: meetingState.userName, text: message });

  input.value = '';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function addChatMessage(sender, text, isSystem = false) {
  const time = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  meetingState.chatMessages.push({ sender, text, time, isSystem });
  const chatPanel = document.getElementById('chatPanel');
  if (!isSystem && chatPanel && !chatPanel.classList.contains('active')) {
    meetingState.unreadCount += 1;
    updateUnreadBadge();
  }
  renderChatMessages();
}

function renderChatMessages() {
  const container = document.getElementById('chatMessages');
  if (!container) return;
  container.innerHTML = meetingState.chatMessages.map((msg) => {
    if (msg.isSystem) {
      return `<div class="chat-message system"><div class="chat-message-text">${escapeHtml(msg.text)}</div></div>`;
    }
    return `<div class="chat-message">
      <div class="chat-message-header">
        <span class="chat-message-name">${escapeHtml(msg.sender)}</span>
        <span class="chat-message-time">${escapeHtml(msg.time)}</span>
      </div>
      <div class="chat-message-text">${escapeHtml(msg.text)}</div>
    </div>`;
  }).join('');
  container.scrollTop = container.scrollHeight;
}

// ============ Participants & Video Grid ============
function initials(name) {
  const safe = String(name || '').trim();
  if (!safe) return '?';
  return safe.split(/\s+/).filter(Boolean).map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function renderParticipants() {
  const container = document.getElementById('participantsList');
  if (!container) return;
  const count = document.getElementById('participantCount');
  if (count) count.textContent = meetingState.participants.length;
  const badge = document.getElementById('participantsBadge');
  if (badge) badge.textContent = meetingState.participants.length;
  container.innerHTML = meetingState.participants.map((p) => {
    const safeName = sanitizeParticipantName(p.name);
    const status = [];
    if (p.isMuted) status.push('Muted');
    if (p.isCameraOff) status.push('Camera off');
    if (p.isSelf) status.push('You');
    return `<div class="participant-item">
      <div class="participant-avatar">${escapeHtml(initials(safeName))}</div>
      <div class="participant-info">
        <div class="participant-name">${escapeHtml(safeName)}${p.isSelf ? ' (You)' : ''}</div>
        <div class="participant-status">${escapeHtml(status.join(' · ') || 'Active')}</div>
      </div>
    </div>`;
  }).join('');
}

function renderVideoGrid() {
  const container = document.getElementById('videoGrid');
  if (!container) return;
  container.innerHTML = meetingState.participants.map((p) => {
    const isSelf = !!p.isSelf;
    const safeId = String(p.id || '').replace(/[^a-zA-Z0-9]/g, '_');
    const safeName = sanitizeParticipantName(p.name);
    const badges = [];
    if (p.isMuted) badges.push('<span class="video-badge muted">🔇</span>');
    if (p.isCameraOff) badges.push('<span class="video-badge">📷 off</span>');
    const reactionBadge = p.reaction
      ? `<span class="tile-reaction-badge">${escapeHtml(p.reaction)}</span>`
      : (p.handRaised ? '<span class="tile-reaction-badge">✋</span>' : '');

    let content;
    if (isSelf && meetingState.screenStream && meetingState.isScreenSharing) {
      // Render live screen share stream for self
      content = `<video id="video-local" autoplay playsinline muted class="video-element screen-share-video"></video>`;
    } else if (!isSelf && p.stream && p.isCameraOff) {
      // Keep remote voice audio playing even when remote camera is off
      content = `<div class="video-placeholder">${escapeHtml(initials(safeName))}</div><audio id="audio-${safeId}" autoplay playsinline></audio>`;
    } else if (p.isCameraOff) {
      content = `<div class="video-placeholder">${escapeHtml(initials(safeName))}</div>`;
    } else if (p.stream) {
      // Real video element for remote streams
      content = `<video id="video-${safeId}" autoplay playsinline class="video-element"></video>`;
    } else if (isSelf && meetingState.localStream && !meetingState.isCameraOff) {
      // Local video
      content = `<video id="video-local" autoplay playsinline muted class="video-element"></video>`;
    } else {
      content = `<div class="video-placeholder">${escapeHtml(initials(safeName))}</div>`;
    }

    return `<div id="tile-${safeId}" class="video-tile ${isSelf ? 'self' : ''}">
      ${content}
      ${reactionBadge}
      ${badges.join('')}
      <div class="video-name">${escapeHtml(safeName)}${isSelf ? ' (You)' : ''}</div>
    </div>`;
  }).join('');

  if (meetingState.participants.length <= 1) {
    container.innerHTML += `<div class="empty-invite-bar">
      <span>You're the only one here</span>
      <button type="button" class="meeting-header-btn" onclick="copyInviteLink()">Invite Participants</button>
    </div>`;
  }

  // Attach streams to video/audio elements after DOM update
  requestAnimationFrame(() => {
    meetingState.participants.forEach(p => {
      if (!p.isSelf && p.stream) {
        const safeId = String(p.id || '').replace(/[^a-zA-Z0-9]/g, '_');
        const videoEl = document.getElementById('video-' + safeId);
        if (videoEl && videoEl.srcObject !== p.stream) {
          videoEl.srcObject = p.stream;
        }
        const audioEl = document.getElementById('audio-' + safeId);
        if (audioEl && audioEl.srcObject !== p.stream) {
          audioEl.srcObject = p.stream;
        }
      }
      if (p.isSelf && meetingState.screenStream && meetingState.isScreenSharing) {
        const localVideo = document.getElementById('video-local');
        if (localVideo && localVideo.srcObject !== meetingState.screenStream) {
          localVideo.srcObject = meetingState.screenStream;
        }
      } else if (p.isSelf && meetingState.localStream && !meetingState.isCameraOff) {
        const localVideo = document.getElementById('video-local');
        if (localVideo && localVideo.srcObject !== meetingState.localStream) {
          localVideo.srcObject = meetingState.localStream;
        }
      }
    });
  });
}

// ============ Auth forms ============
function handleSignIn(event) {
  if (event) event.preventDefault();
  const email = (document.getElementById('email') || {}).value || '';
  if (!email) { showToast('Please enter your email.'); return; }
  showToast(`Signed in as ${email}`, 3500);
  setTimeout(() => { window.location.href = 'index.html'; }, 900);
}

function handleSignUp(event) {
  if (event) event.preventDefault();
  const firstName = (document.getElementById('firstName') || {}).value || '';
  const email = (document.getElementById('email') || {}).value || '';
  if (!firstName || !email) { showToast('Please fill in your name and email.'); return; }
  showToast(`Account created for ${firstName}!`, 3500);
  setTimeout(() => { window.location.href = 'index.html'; }, 900);
}

// ============ Utilities ============
function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

function updateMeetingTime() {
  const timeElement = document.getElementById('meetingTimeDisplay');
  if (!timeElement || !meetingState.startTime) return;
  const elapsed = Math.floor((Date.now() - meetingState.startTime) / 1000);
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;
  const pad = (n) => String(n).padStart(2, '0');
  timeElement.textContent = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// Close modals when clicking the backdrop
window.addEventListener('click', function (event) {
  if (event.target.classList && event.target.classList.contains('modal')) {
    event.target.classList.remove('active');
  }
});

// Keyboard shortcuts
document.addEventListener('keydown', function (event) {
  if (!meetingState.isActive) return;
  const tag = (event.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

  if (event.altKey && event.key.toLowerCase() === 'm') { event.preventDefault(); toggleMute(); }
  if (event.altKey && event.key.toLowerCase() === 'v') { event.preventDefault(); toggleCamera(); }
  if (event.altKey && event.key.toLowerCase() === 'c') { event.preventDefault(); toggleChat(); }
  if (event.altKey && event.key.toLowerCase() === 'p') { event.preventDefault(); toggleParticipants(); }
});

// Cleanup on page unload
window.addEventListener('beforeunload', function () {
  if (meetingState.peer) {
    broadcastStateChange('leave', { userName: meetingState.userName });
    meetingState.peer.destroy();
  }
  if (meetingState.localStream) {
    meetingState.localStream.getTracks().forEach(t => t.stop());
  }
});

// ============ Cookie Consent ============
function acceptCookies() {
  var banner = document.getElementById('cookie-banner');
  if (banner) banner.classList.remove('active');
  try { localStorage.setItem('rduo_cookies_accepted', '1'); } catch(e) {}
}

function openCookiePreferences() {
  var el = document.getElementById('cookie-preference-center');
  if (el) { el.style.display = 'block'; el.scrollIntoView({ behavior: 'smooth' }); }
}

function showCookieBanner() {
  try {
    if (localStorage.getItem('rduo_cookies_accepted')) return;
  } catch(e) {}
  var banner = document.getElementById('cookie-banner');
  if (banner) banner.classList.add('active');
}

// Show cookie banner on load if not accepted
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(showCookieBanner, 1000);
});
