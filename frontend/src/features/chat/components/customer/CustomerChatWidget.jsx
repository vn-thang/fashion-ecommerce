import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

import { useAuth } from '../../../auth/store/authContext';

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
  const [isPromptOpen, setIsPromptOpen] = useState(false);

  return (
    <>
      {isPromptOpen && (
        <section
          aria-label="Đăng nhập để sử dụng chat"
          className="fixed bottom-24 right-4 z-[9998] w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-gray-900/15 sm:right-6"
        >
          <header className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <h2 className="text-sm font-bold text-gray-800">
              Chat với FashionHub
            </h2>
            <button
              type="button"
              onClick={() => setIsPromptOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
              aria-label="Đóng thông báo đăng nhập"
            >
              <X size={18} />
            </button>
          </header>
          <div className="space-y-4 p-4">
            <p className="text-sm leading-6 text-gray-600">
              Đăng nhập để tiếp tục trò chuyện.
            </p>
            <div className="flex gap-2">
              <Link
                to="/login"
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-center text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Đăng ký
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="fixed bottom-5 right-4 z-[9999] sm:right-6">
        <CustomerChatButton
          onClick={() => setIsPromptOpen(open => !open)}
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