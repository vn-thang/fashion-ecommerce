import { useAuth } from '../../../auth/store/authContext';
import { useAuthStore } from '../../../auth/hooks/useAuthStore';

import CustomerChat from './CustomerChat';
import CustomerChatButton from './CustomerChatButton';
import AIChatWidget from '../../../aiChat/components/AIChatWidget';

import { useCustomerChat } from '../../hooks/useCustomerChat';
import { useCustomerChatContext } from '../../context/CustomerChatContext';

const CustomerChatContent = ({
  currentUserId,
  isOpen,
  mode,
  toggleChat,
  switchToAI
}) => {
  const chat = useCustomerChat({
    currentUserId,
    isOpen: isOpen && mode === 'human'
  });

  return (
    <>
      {isOpen && mode === 'human' && (
        <div className="fixed bottom-24 right-4 z-[9998] flex h-[600px] w-[390px] max-h-[calc(100vh-120px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-gray-900/15 sm:right-6">

          <CustomerChat
            currentUserId={currentUserId}
            conversation={chat.conversation}
            messages={chat.messages}
            loading={chat.loading}
            sending={chat.sending}
            sendMessage={chat.sendMessage}
            sendAttachment={chat.sendAttachment}
            isConnected={chat.isConnected}
            adminPresence={chat.adminPresence}
            isAdminTyping={chat.isAdminTyping}
            switchToAI={switchToAI}
          />

        </div>
      )}

      <AIChatWidget />

      <div className="fixed bottom-5 right-4 z-[9999] sm:right-6">

        <CustomerChatButton
          onClick={toggleChat}
          unreadCount={chat.unreadCount}
          store={chat.conversation?.store}
          adminPresence={chat.adminPresence}
        />

      </div>
    </>
  );
};

const GuestCustomerChatWidget = () => {
  const { isOpen, mode, openAiChat, toggleChat } =
    useCustomerChatContext();
  const { storeName, logoUrl } = useAuthStore();
  const store = { storeName, logoUrl };

  return (
    <>
      <AIChatWidget store={store} />

      <div className="fixed bottom-5 right-4 z-[9999] sm:right-6">
        <CustomerChatButton
          store={store}
          onClick={() => {
            if (isOpen && mode === 'ai') {
              toggleChat();
            } else {
              openAiChat();
            }
          }}
        />
      </div>
    </>
  );
};

const CustomerChatWidget = () => {
  const { user } = useAuth();
  const {
    isOpen,
    mode,
    toggleChat,
    switchToAI
  } = useCustomerChatContext();
  const currentUserId = user?.id;

  if (user?.role === 'Admin') {
    return null;
  }

  if (!currentUserId) {
    return <GuestCustomerChatWidget />;
  }

  return (
    <CustomerChatContent
      currentUserId={currentUserId}
      isOpen={isOpen}
      mode={mode}
      toggleChat={toggleChat}
      switchToAI={switchToAI}
    />
  );
};

export default CustomerChatWidget;