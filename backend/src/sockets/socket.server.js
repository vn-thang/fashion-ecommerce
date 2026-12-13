const { Server } = require('socket.io');
const socketAuth = require('./socket.auth');
const registerChatSocket = require('./chat.socket');

let ioInstance = null;

const initSocket = (server) => {
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:4173',
  process.env.FRONTEND_URL,
].filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});
ioInstance = io;

  io.use(socketAuth);

  io.on('connection', (socket) => {
    console.log(
      `Socket connected: ${socket.id} - User: ${socket.user.userId}`
    );

    registerChatSocket(io, socket);

    socket.on('disconnect', (reason) => {
      console.log(
        `Socket disconnected: ${socket.id} - ${reason}`
      );
    });
  });

  return io;
};

initSocket.emitToConversation = (conversationId, event, payload) => {
  if (!ioInstance) return false;

  ioInstance
    .to(`conversation:${conversationId}`)
    .emit(event, payload);
  return true;
};

initSocket.emitToChatOperators = (event, payload) => {
  if (!ioInstance) return false;

  for (const socket of ioInstance.sockets.sockets.values()) {
    const permissions = socket.user?.permissions || [];
    const canReceiveHandoff =
      permissions.includes('*') ||
      permissions.includes('chat.read');

    if (
      ['ADMIN', 'STAFF'].includes(socket.user?.role) &&
      canReceiveHandoff
    ) {
      socket.emit(event, payload);
    }
  }

  return true;
};

module.exports = initSocket;