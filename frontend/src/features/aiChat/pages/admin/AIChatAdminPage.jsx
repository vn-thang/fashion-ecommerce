import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  Search,
  ThumbsDown,
  ThumbsUp,
  UserRound
} from 'lucide-react';
import { aiAdminApi } from '../../api/aiAdminApi';

const PAGE_SIZE = 20;

const formatDate = value =>
  value
    ? new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short'
      }).format(new Date(value))
    : 'Chưa có tin nhắn';

const formatPercent = value =>
  `${(Number(value || 0) * 100).toFixed(1)}%`;

const formatUsd = value =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 4
  }).format(Number(value || 0));

const metricCards = [
  {
    key: 'messagesReceived',
    label: 'Tin nhắn nhận được',
    icon: MessageSquareText,
    color: 'bg-indigo-50 text-indigo-600',
    getValue: data => data?.totals?.messagesReceived ?? 0
  },
  {
    key: 'successRate',
    label: 'Tỷ lệ trả lời thành công',
    icon: CheckCircle2,
    color: 'bg-emerald-50 text-emerald-600',
    getValue: data => formatPercent(data?.rates?.successRate)
  },
  {
    key: 'messagesFailed',
    label: 'Lượt trả lời lỗi',
    icon: AlertCircle,
    color: 'bg-rose-50 text-rose-600',
    getValue: data => data?.totals?.messagesFailed ?? 0
  },
  {
    key: 'handoffsRequested',
    label: 'Yêu cầu gặp nhân viên',
    icon: UserRound,
    color: 'bg-amber-50 text-amber-600',
    getValue: data => data?.totals?.handoffsRequested ?? 0
  },
  {
    key: 'positiveFeedbackRate',
    label: 'Đánh giá tích cực',
    icon: ThumbsUp,
    color: 'bg-sky-50 text-sky-600',
    getValue: data =>
      `${formatPercent(data?.rates?.positiveFeedbackRate)} (${data?.totals?.positiveFeedback ?? 0}/${data?.totals?.feedbackSubmitted ?? 0})`
  },
  {
    key: 'averageResponseTimeMs',
    label: 'Thời gian phản hồi TB',
    icon: Clock3,
    color: 'bg-violet-50 text-violet-600',
    getValue: data =>
      `${(Number(data?.averageResponseTimeMs || 0) / 1000).toFixed(1)} giây`
  },
  {
    key: 'estimatedCostUsd',
    label: 'Chi phí ước tính',
    icon: Bot,
    color: 'bg-slate-100 text-slate-600',
    getValue: data => formatUsd(data?.estimatedCostUsd)
  }
];

const getMetricsRange = days => {
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);

  return {
    from: from.toISOString(),
    to: to.toISOString()
  };
};

const AIChatAdminPage = () => {
  const [rangeDays, setRangeDays] = useState(7);
  const [metrics, setMetrics] = useState(null);
  const [metricsError, setMetricsError] = useState('');
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsRefresh, setMetricsRefresh] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [conversations, setConversations] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [listError, setListError] = useState('');
  const [listLoading, setListLoading] = useState(true);
  const [selectedId, setSelectedId] = useState('');
  const [conversation, setConversation] = useState(null);
  const [detailError, setDetailError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let active = true;

    aiAdminApi
      .getMetrics(getMetricsRange(rangeDays))
      .then(response => {
        if (active) {
          setMetrics(response.data);
          setMetricsError('');
        }
      })
      .catch(error => {
        if (active) {
          setMetricsError(
            error.response?.data?.message ||
              'Không tải được thống kê AI.'
          );
        }
      })
      .finally(() => {
        if (active) setMetricsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [rangeDays, metricsRefresh]);

  useEffect(() => {
    let active = true;

    aiAdminApi
      .getConversations({
        page,
        limit: PAGE_SIZE,
        search
      })
      .then(response => {
        if (!active) return;
        const result = response.data;
        setConversations(result.items || []);
        setPagination(result.pagination);
        setListError('');
      })
      .catch(error => {
        if (active) {
          setListError(
            error.response?.data?.message ||
              'Không tải được danh sách hội thoại.'
          );
        }
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, search]);

  useEffect(() => {
    if (!selectedId) return undefined;

    let active = true;

    aiAdminApi
      .getConversation(selectedId)
      .then(response => {
        if (active) {
          setConversation(response.data);
          setDetailError('');
        }
      })
      .catch(error => {
        if (active) {
          setDetailError(
            error.response?.data?.message ||
              'Không tải được nội dung hội thoại.'
          );
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId]);

  const submitSearch = event => {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    if (nextSearch === search && page === 1) return;

    setListLoading(true);
    setListError('');
    setPage(1);
    setSearch(nextSearch);
  };

  const changeRange = event => {
    setMetricsLoading(true);
    setMetricsError('');
    setRangeDays(Number(event.target.value));
  };

  const reloadMetrics = () => {
    setMetricsLoading(true);
    setMetricsError('');
    setMetricsRefresh(value => value + 1);
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 animate-fadeIn">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Vận hành trợ lý mua sắm
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-800">
            Quản lý AI Chat
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Theo dõi chất lượng, chi phí và xem lại hội thoại để cải thiện tư vấn.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Thống kê
          <select
            value={rangeDays}
            onChange={changeRange}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400"
          >
            <option value={1}>24 giờ qua</option>
            <option value={7}>7 ngày qua</option>
            <option value={30}>30 ngày qua</option>
          </select>
        </label>
      </header>

      {metricsError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {metricsError}
        </div>
      )}

      <section
        aria-label="Thống kê AI"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metricCards.map(card => {
          const Icon = card.icon;

          return (
            <article
              key={card.key}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-gray-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-xl font-bold text-slate-800">
                    {metricsLoading || !metrics
                      ? '—'
                      : card.getValue(metrics)}
                  </p>
                </div>
                <span className={`rounded-lg p-2 ${card.color}`}>
                  <Icon size={18} />
                </span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-800">
            Hội thoại AI
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Nội dung chỉ dành cho Admin có quyền truy cập.
          </p>
        </div>

        <div className="grid h-[560px] min-h-[460px] max-h-[760px] grid-rows-[minmax(0,1fr)_minmax(0,1fr)] lg:h-[min(70vh,760px)] lg:grid-cols-[340px_minmax(0,1fr)] lg:grid-rows-1">
          <aside className="flex min-h-0 flex-col overflow-hidden border-b border-gray-100 lg:border-b-0 lg:border-r">
            <form
              onSubmit={submitSearch}
              className="flex gap-2 border-b border-gray-100 p-3"
            >
              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  value={searchInput}
                  onChange={event => setSearchInput(event.target.value)}
                  maxLength={100}
                  placeholder="Tìm tên khách hoặc tiêu đề"
                  className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-400"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Tìm
              </button>
            </form>

            {listError && (
              <p role="alert" className="m-3 text-xs text-rose-600">
                {listError}
              </p>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {listLoading ? (
                <div className="flex items-center justify-center gap-2 p-8 text-xs text-gray-500">
                  <LoaderCircle size={16} className="animate-spin" />
                  Đang tải hội thoại...
                </div>
              ) : conversations.length ? (
                conversations.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (selectedId === item.id) return;
                      setSelectedId(item.id);
                      setConversation(null);
                      setDetailError('');
                      setDetailLoading(true);
                    }}
                    className={`w-full border-b border-gray-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      selectedId === item.id ? 'bg-indigo-50' : ''
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-800">
                        {item.user?.fullName || 'Khách hàng'}
                      </span>
                      <span className="shrink-0 text-[10px] text-gray-400">
                        {formatDate(item.lastMessageAt || item.createdAt)}
                      </span>
                    </span>
                    <span className="mt-1 block truncate text-xs text-gray-600">
                      {item.title || 'Cuộc trò chuyện mới'}
                    </span>
                    <span className="mt-1 block text-[10px] text-gray-400">
                      {item._count?.messages ?? 0} tin nhắn
                    </span>
                  </button>
                ))
              ) : (
                <p className="p-8 text-center text-xs text-gray-500">
                  Chưa có hội thoại phù hợp.
                </p>
              )}
            </div>

            {pagination && pagination.totalPages > 1 && (
              <div className="flex shrink-0 items-center justify-between border-t border-gray-100 px-3 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setListLoading(true);
                    setPage(current => Math.max(1, current - 1));
                  }}
                  disabled={page <= 1 || listLoading}
                  className="rounded-md px-2 py-1 text-xs text-indigo-600 disabled:text-gray-300"
                >
                  Trước
                </button>
                <span className="text-[10px] text-gray-500">
                  {page}/{pagination.totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setListLoading(true);
                    setPage(current =>
                      Math.min(pagination.totalPages, current + 1)
                    );
                  }}
                  disabled={page >= pagination.totalPages || listLoading}
                  className="rounded-md px-2 py-1 text-xs text-indigo-600 disabled:text-gray-300"
                >
                  Sau
                </button>
              </div>
            )}
          </aside>

          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
            {detailLoading ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-sm text-gray-500">
                <LoaderCircle size={18} className="animate-spin" />
                Đang tải nội dung...
              </div>
            ) : detailError ? (
              <div role="alert" className="m-5 text-sm text-rose-600">
                {detailError}
              </div>
            ) : conversation ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-5 py-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      {conversation.user?.fullName || 'Khách hàng'}
                    </h3>
                    <p className="mt-0.5 text-[10px] text-gray-500">
                      {conversation.title || 'Cuộc trò chuyện mới'}
                    </p>
                  </div>
                  <span className="text-[10px] text-gray-400">
                    Tạo lúc {formatDate(conversation.createdAt)}
                  </span>
                </div>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-slate-50 p-4">
                  {conversation.messages?.map(message => {
                    const isUser = message.role === 'USER';

                    return (
                      <article
                        key={message.id}
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3 py-2 ${
                            isUser
                              ? 'rounded-br-md bg-indigo-600 text-white'
                              : 'rounded-bl-md border border-gray-100 bg-white text-slate-800'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words text-xs leading-5">
                            {message.content}
                          </p>
                          <div
                            className={`mt-1 flex items-center justify-between gap-3 text-[9px] ${
                              isUser ? 'text-indigo-100' : 'text-gray-400'
                            }`}
                          >
                            <span>{formatDate(message.createdAt)}</span>
                            {message.status !== 'SENT' && (
                              <span>{message.status}</span>
                            )}
                          </div>
                          {message.feedback && (
                            <div className="mt-2 border-t border-gray-100 pt-2 text-[10px] text-gray-600">
                              <p className="flex items-center gap-1 font-semibold">
                                {message.feedback.rating === 'UP' ? (
                                  <ThumbsUp size={12} className="text-emerald-600" />
                                ) : (
                                  <ThumbsDown size={12} className="text-rose-600" />
                                )}
                                {message.feedback.rating === 'UP'
                                  ? 'Khách đánh giá hữu ích'
                                  : 'Khách đánh giá chưa hữu ích'}
                              </p>
                              {message.feedback.comment && (
                                <p className="mt-1 whitespace-pre-wrap">
                                  {message.feedback.comment}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
                <p className="shrink-0 border-t border-gray-100 px-4 py-2 text-[10px] text-gray-400">
                  Hiển thị tối đa 50 tin nhắn gần nhất.
                </p>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center text-gray-400">
                <Bot size={32} className="mb-3 text-indigo-300" />
                <p className="text-sm font-medium text-gray-600">
                  Chọn một hội thoại để xem nội dung
                </p>
                <p className="mt-1 text-xs">
                  Bạn có thể kiểm tra phản hồi và góp ý của khách hàng.
                </p>
                {metricsError && (
                  <button
                    type="button"
                    onClick={reloadMetrics}
                    className="mt-3 inline-flex items-center gap-1 text-xs text-indigo-600"
                  >
                    <RefreshCw size={13} />
                    Tải lại thống kê
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default AIChatAdminPage;
