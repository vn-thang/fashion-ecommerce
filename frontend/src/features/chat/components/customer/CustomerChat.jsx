import ChatMessageList from '../ChatMessageList';
import ChatInput from '../ChatInput';
import { Bot } from 'lucide-react';

const formatLastSeen = date => {
  if (!date) return 'Không rõ'
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return 'Không rõ';

  const diff = Date.now() - value.getTime();

  if (diff < 60 * 1000) return 'Vừa hoạt động';

  const minutes = Math.floor(diff / (60 * 1000));

  if (minutes < 60) {
    return `Hoạt động ${minutes} phút trước`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `Hoạt động ${hours} giờ trước`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `Hoạt động ${days} ngày trước`;
  }

  return value.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

const CustomerChat = ({
  currentUserId,
  conversation,
  messages,
  loading,
  sending,
  sendMessage,
  sendAttachment,
  handleTypingStart,
  handleTypingStop,
  adminPresence,
  isAdminTyping,
  switchToAI
}) => {
  if (loading && !conversation) {
    return (
      <div className="flex h-full items-center justify-center bg-white text-xs text-gray-400">
        Đang tải cuộc trò chuyện...
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center bg-white px-6 text-center text-xs text-gray-400">
        Không tìm thấy cuộc trò chuyện.
      </div>
    );
  }

  const isAdminOnline = adminPresence?.isOnline === true;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <header className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative shrink-0">
            {conversation.store?.logoUrl ? (
              <img
                src={conversation.store.logoUrl}
                alt={conversation.store.storeName || 'Shop'}
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-600">
                {conversation.store?.storeName?.trim()?.charAt(0)?.toUpperCase() || 'S'}
              </div>
            )}

         <span
  className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${
    isAdminOnline ? 'bg-emerald-500' : 'bg-gray-300'
  }`}
/>
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-xs font-bold text-gray-800">
              {conversation.store?.storeName || 'FashionHub'}
            </h3>

           <div>
            <p className="text-[11px] text-gray-400">
              {isAdminOnline
                ? 'Đang hoạt động'
                : formatLastSeen(adminPresence?.lastSeenAt)}
            </p>
          </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {conversation.status === 'CLOSED' && (
            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-semibold text-gray-500">
              Đã đóng
            </span>
          )}
          <button
            type="button"
            onClick={switchToAI}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
            aria-label="Quay lại trò chuyện với trợ lý AI"
          >
            <Bot size={13} />
            Trợ lý AI
          </button>
        </div>
      </header>

      <ChatMessageList
        messages={messages}
        conversationId={conversation.id}
        currentUserId={currentUserId}
        loading={loading}
        otherUser={{
          fullName: conversation.store?.storeName,
          avatarUrl: conversation.store?.logoUrl
        }}
      />

      {isAdminTyping && (
        <div className="shrink-0 px-4 pb-2 text-xs text-gray-400">
          FashionHub đang nhập...
        </div>
      )}

      <ChatInput
        onSend={sendMessage}
        onSendAttachment={sendAttachment}
        onTypingStart={handleTypingStart}
        onTypingStop={handleTypingStop}
        sending={sending}
      />
    </div>
  );
};

export default CustomerChat;