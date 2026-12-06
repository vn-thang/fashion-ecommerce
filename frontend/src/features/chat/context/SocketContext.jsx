import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../../auth/store/authContext';

const SocketContext = createContext(null);

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL;
console.log('[SOCKET URL]', SOCKET_URL);

export const SocketProvider = ({ children }) => {
  const { token } = useAuth();
  const socketRef = useRef(null);
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }

      setSocket(null);
      setIsConnected(false);
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: {
        token
      },
      withCredentials: true,
      transports: ['websocket', 'polling']
    });

    socketRef.current = socket;
    setSocket(socket);

    socket.on('connect', () => {  console.log('[SOCKET CONNECTED]', socket.id);

      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', error => {
      console.error(
        '[CHAT SOCKET] Connect error:',
        error.message
      );

      setIsConnected(false);
    });

    return () => {
      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }

      setSocket(currentSocket =>
        currentSocket === socket ? null : currentSocket
      );
      setIsConnected(false);
    };
  }, [token]);

  const disconnectSocket = () => {
    if (!socketRef.current) {
      return;
    }

    socketRef.current.disconnect();
    socketRef.current = null;
    setSocket(null);
    setIsConnected(false);
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        disconnectSocket
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () =>
  useContext(SocketContext);