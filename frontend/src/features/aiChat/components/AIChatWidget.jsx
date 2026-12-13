import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  LoaderCircle,
  Plus,
  Send,
  ThumbsDown,
  ThumbsUp,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../auth/store/authContext';
import { useCustomerChatContext } from '../../chat/context/CustomerChatContext';
import { aiChatApi } from '../api/aiChatApi';

const formatPrice = value => {
  if (typeof value !== 'number') return 'Liên hệ';

  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0
  }).format(value);
};

const renderMessageContent = content =>
  String(content || '')
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={index} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }

      return part;
    });

const ProductCard = ({ product }) => (
  <Link
    to={`/product/${product.slug}`}
    className="mt-2 flex gap-3 rounded-xl border border-gray-200 bg-white p-2 text-left transition hover:border-indigo-300"
  >
    {product.thumbnailUrl ? (
      <img
        src={product.thumbnailUrl}
        alt={product.name}
        className="h-16 w-16 shrink-0 rounded-lg object-cover"
      />
    ) : (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-400">
        <Bot size={20} />
      </div>
    )}
    <span className="min-w-0 flex-1">
      <span className="block line-clamp-2 text-xs font-semibold text-gray-800">
        {product.name}
      </span>
      {product.brandName && (
        <span className="mt-0.5 block truncate text-[10px] text-gray-500">
          {product.brandName}
        </span>
      )}
      <span className="mt-1 block text-xs font-bold text-indigo-600">
        {product.minPrice === product.maxPrice
          ? formatPrice(product.minPrice)
          : `${formatPrice(product.minPrice)} - ${formatPrice(product.maxPrice)}`}
      </span>
      {product.colors?.length > 0 && (
        <span className="mt-1 block text-[10px] text-gray-600">
          Màu: {product.colors.join(', ')}
        </span>
      )}
      {product.sizes?.length > 0 && (
        <span className="mt-0.5 block text-[10px] text-gray-600">
          Size còn hàng: {product.sizes.join(', ')}
        </span>
      )}
    </span>
  </Link>
);

const AssistantFeedback = ({ conversationId, message }) => {
  const [feedback, setFeedback] = useState(message.feedback || null);
  const [rating, setRating] = useState(message.feedback?.rating || '');
  const [comment, setComment] = useState(message.feedback?.comment || '');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async selectedRating => {
    setSaving(true);
    setError('');

    try {
      const response = await aiChatApi.submitFeedback(
        conversationId,
        message.id,
        {
          rating: selectedRating,
          comment: selectedRating === 'DOWN' ? comment : ''
        }
      );
      setFeedback(response.data);
      setRating(selectedRating);
      setEditing(false);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Không lưu được đánh giá. Vui lòng thử lại.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-2 border-t border-gray-100 pt-2">
      <div className="flex items-center gap-2 text-[10px] text-gray-500">
        <span>{feedback ? 'Cảm ơn góp ý của bạn' : 'Câu trả lời này hữu ích?'}</span>
        <button
          type="button"
          onClick={() => submit('UP')}
          disabled={saving}
          aria-label="Đánh giá câu trả lời hữu ích"
          className={`rounded p-1 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50 ${
            rating === 'UP' ? 'text-emerald-700' : ''
          }`}
        >
          <ThumbsUp size={13} />
        </button>
        <button
          type="button"
          onClick={() => {
            setRating('DOWN');
            setEditing(true);
          }}
          disabled={saving}
          aria-label="Đánh giá câu trả lời chưa hữu ích"
          className={`rounded p-1 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 ${
            rating === 'DOWN' ? 'text-rose-700' : ''
          }`}
        >
          <ThumbsDown size={13} />
        </button>
      </div>
      {editing && (
        <div className="mt-2 space-y-2">
          <textarea
            value={comment}
            onChange={event => setComment(event.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Bạn muốn góp ý thêm điều gì?"
            className="w-full resize-y rounded-lg border border-gray-200 px-2 py-1.5 text-[10px] outline-none focus:border-indigo-400"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => submit('DOWN')}
              disabled={saving}
              className="rounded-md bg-indigo-600 px-2.5 py-1 text-[10px] font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setRating(feedback?.rating || '');
                setComment(feedback?.comment || '');
              }}
              disabled={saving}
              className="rounded-md px-2 py-1 text-[10px] text-gray-500 hover:bg-gray-100"
            >
              Hủy
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-[10px] text-red-600">{error}</p>}
    </div>
  );
};

const AIChatPanel = ({ isAuthenticated, store }) => {
  const {
    openChat,
    closeChat,
    isOpen,
    mode
  } = useCustomerChatContext();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [handoffLoading, setHandoffLoading] = useState(false);
  const [error, setError] = useState('');
  const messagesContainerRef = useRef(null);

  useEffect(() => {
    if (!isOpen || mode !== 'ai') return;

    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [isOpen, mode, messages, loading, sending]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let cancelled = false;

    const loadChat = async () => {
      setLoading(true);
      setError('');

      try {
        const conversationResponse =
          await aiChatApi.getConversation();
        const nextConversation = conversationResponse.data;

        if (cancelled) return;

        setConversation(nextConversation);

        const messagesResponse = await aiChatApi.getMessages(
          nextConversation.id
        );

        if (!cancelled) {
          setMessages(messagesResponse.data || []);
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(
            requestError.response?.data?.message ||
              'Không tải được cuộc trò chuyện AI.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadChat();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const startNewConversation = async () => {
    if (!isAuthenticated) return;
    setError('');
    setLoading(true);

    try {
      const response = await aiChatApi.createConversation();
      setConversation(response.data);
      setMessages([]);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Không thể tạo cuộc trò chuyện mới.'
      );
    } finally {
      setLoading(false);
    }
  };

  const requestHumanHandoff = async () => {
    if (!isAuthenticated || !conversation || handoffLoading) return;

    setHandoffLoading(true);
    setError('');

    try {
      const response = await aiChatApi.requestHumanHandoff(
        conversation.id
      );
      openChat();

      if (response.data?.notificationSent === false) {
        toast.error(
          'Live chat đã mở nhưng chưa gửi được thông báo cho nhân viên. Cuộc trò chuyện AI vẫn được giữ riêng.'
        );
      } else {
        toast.success('Đã mở live chat riêng để bạn trao đổi với nhân viên.');
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Không thể chuyển sang live chat. Vui lòng thử lại.'
      );
    } finally {
      setHandoffLoading(false);
    }
  };

  const sendMessage = async event => {
    event.preventDefault();
    const content = draft.trim();

    if (!isAuthenticated || !content || sending || !conversation) return;

    setSending(true);
    setError('');

    try {
      const response = await aiChatApi.sendMessage(
        conversation.id,
        content
      );

      setMessages(current => [
        ...current,
        response.data.userMessage,
        response.data.assistantMessage
      ]);
      setDraft('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Không gửi được tin nhắn. Vui lòng thử lại.'
      );

      try {
        const messagesResponse = await aiChatApi.getMessages(
          conversation.id
        );
        setMessages(messagesResponse.data || []);
      } catch (historyError) {
        console.error(
          '[AIChat] Could not refresh message history:',
          historyError
        );
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={`fixed bottom-24 right-4 z-[9998] sm:right-6 ${
        isOpen && mode === 'ai' ? '' : 'hidden'
      }`}
    >
        <section className="flex h-[min(600px,calc(100vh-120px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-gray-900/15">
          <header className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                {store?.logoUrl ? (
                  <img
                    src={store.logoUrl}
                    alt={store.storeName || 'FashionHub'}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <Bot size={19} />
                )}
              </span>
              <div>
                <h2 className="text-sm font-bold text-gray-800">
                  Trợ lý mua sắm {store?.storeName || 'FashionHub'}
                </h2>
               
              </div>
            </div>
            <div className="flex items-center gap-1">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={startNewConversation}
                  disabled={loading || sending}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                  aria-label="Bắt đầu cuộc trò chuyện mới"
                  title="Cuộc trò chuyện mới"
                >
                  <Plus size={18} />
                </button>
              )}
              <button
                type="button"
                onClick={closeChat}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
                aria-label="Đóng trợ lý AI"
              >
                <X size={18} />
              </button>
            </div>
          </header>

          <div
            ref={messagesContainerRef}
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4"
          >
            {!isAuthenticated ? (
              <div className="flex items-start gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-indigo-600">
                  {store?.logoUrl ? (
                    <img
                      src={store.logoUrl}
                      alt={store.storeName || 'FashionHub'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Bot size={15} />
                  )}
                </span>
                <div className="max-w-[88%] rounded-2xl rounded-bl-md border border-gray-100 bg-white px-3 py-2.5 text-xs leading-5 text-gray-800">
                  <p>
                    Vui lòng đăng nhập để tiếp tục nhận tư vấn và hỗ trợ từ FashionHub.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Link
                      to="/login"
                      className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      to="/register"
                      className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-center text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
                    >
                      Đăng ký
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <>
            {loading && messages.length === 0 && (
              <div className="flex h-full items-center justify-center text-xs text-gray-500">
                <LoaderCircle className="mr-2 animate-spin" size={16} />
                Đang tải cuộc trò chuyện...
              </div>
            )}

            {!loading && messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center px-5 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                  <Bot size={24} />
                </span>
                <p className="text-sm font-semibold text-gray-800">
                  Bạn đang tìm sản phẩm nào?
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Hãy mô tả loại đồ, màu sắc hoặc mức giá bạn muốn.
                </p>
              </div>
            )}

            {messages.map(message => {
              const isUser = message.role === 'USER';

              return (
                <div
                  key={message.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2.5 ${
                      isUser
                        ? 'rounded-br-md bg-indigo-600 text-white'
                        : 'rounded-bl-md border border-gray-100 bg-white text-gray-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words text-xs leading-5">
                      {renderMessageContent(message.content)}
                    </p>
                    {message.status === 'FAILED' && (
                      <p className="mt-1 text-[10px] text-red-500">
                        Chưa gửi được đến AI
                      </p>
                    )}
                    {(message.products || []).map(product => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                    {(message.sources || []).length > 0 && (
                      <div className="mt-2 border-t border-gray-100 pt-2">
                        <p className="text-[10px] font-semibold text-gray-500">
                          Nguồn tham khảo
                        </p>
                        {message.sources.map(source => (
                          <Link
                            key={source.id}
                            to={source.url}
                            className="mt-1 block text-[10px] text-indigo-600 hover:underline"
                          >
                            {source.title}
                          </Link>
                        ))}
                      </div>
                    )}
                    {!isUser && message.status === 'SENT' && (
                      <AssistantFeedback
                        conversationId={conversation?.id}
                        message={message}
                      />
                    )}
                    <p
                      className={`mt-1 text-right text-[9px] ${
                        isUser ? 'text-indigo-100' : 'text-gray-400'
                      }`}
                    >
                      {new Date(message.createdAt).toLocaleTimeString(
                        'vi-VN',
                        { hour: '2-digit', minute: '2-digit' }
                      )}
                    </p>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-gray-100 bg-white px-3 py-2.5 text-xs text-gray-500">
                  <LoaderCircle className="animate-spin" size={14} />
                  Trợ lý FashionHub đang phản hồi...
                </div>
              </div>
            )}
              </>
            )}
          </div>

          {isAuthenticated && error && (
            <p className="shrink-0 border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          {!isAuthenticated && (
            <div className="flex shrink-0 items-end gap-2 border-t border-gray-100 bg-white p-3">
              <textarea
                disabled
                aria-label="Đăng nhập để gửi tin nhắn"
                placeholder="Đăng nhập để gửi tin nhắn..."
                rows={1}
                className="max-h-24 min-h-10 flex-1 resize-none rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-gray-400"
              />
              <button
                type="button"
                disabled
                aria-label="Đăng nhập để gửi tin nhắn"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white opacity-50"
              >
                <Send size={17} />
              </button>
            </div>
          )}

          {isAuthenticated && (
            <>
              <form
                onSubmit={sendMessage}
                className="flex shrink-0 items-end gap-2 border-t border-gray-100 bg-white p-3"
              >
                <textarea
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage(event);
                    }
                  }}
                  maxLength={2000}
                  rows={1}
                  disabled={sending || loading || !conversation}
                  placeholder="Nhập tin nhắn..."
                  className="max-h-24 min-h-10 flex-1 resize-y rounded-xl border border-gray-200 px-3 py-2.5 text-xs outline-none focus:border-indigo-400 disabled:bg-gray-50"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending || loading || !conversation}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Gửi tin nhắn"
                >
                  {sending ? (
                    <LoaderCircle className="animate-spin" size={17} />
                  ) : (
                    <Send size={17} />
                  )}
                </button>
              </form>
              <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2">
                <button
                  type="button"
                  onClick={requestHumanHandoff}
                  disabled={!conversation || loading || handoffLoading}
                  className="ml-auto shrink-0 text-[10px] font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                >
                  {handoffLoading ? 'Đang chuyển...' : 'Chat với nhân viên'}
                </button>
              </div>
            </>
          )}
        </section>
    </div>
  );
};

const AIChatWidget = ({ store }) => {
  const { user } = useAuth();
  const isAuthenticatedCustomer =
    Boolean(user?.id) &&
    String(user?.role).toLowerCase() === 'customer';

  if (user && !isAuthenticatedCustomer) {
    return null;
  }

  return (
    <AIChatPanel
      key={user?.id || 'guest'}
      isAuthenticated={isAuthenticatedCustomer}
      store={store}
    />
  );
};

export default AIChatWidget;
