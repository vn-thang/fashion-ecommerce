const POLICY_DOCUMENTS = [
  {
    id: 'shipping-scope',
    title: 'Chính sách vận chuyển - Phạm vi giao hàng',
    href: '/shipping-policy',
    keywords: 'phạm vi giao hàng ship tỉnh thành địa chỉ nhận',
    content:
      'FashionHub hỗ trợ giao hàng đến hầu hết các tỉnh, thành phố trên toàn quốc thông qua các đơn vị vận chuyển phù hợp. Địa chỉ giao hàng được xác định theo thông tin khách hàng cung cấp khi đặt hàng. Khách hàng cần kiểm tra chính xác họ tên, số điện thoại và địa chỉ trước khi xác nhận đơn.'
  },
  {
    id: 'shipping-processing',
    title: 'Chính sách vận chuyển - Xử lý đơn hàng',
    href: '/shipping-policy',
    keywords: 'xử lý chuẩn bị đơn hàng thời gian ngày nghỉ lễ flash sale',
    content:
      'Đơn hàng thông thường được xử lý trong vòng 24 giờ. Đơn đặt vào ngày nghỉ hoặc ngày lễ có thể được xử lý vào ngày làm việc tiếp theo. Thời gian xử lý có thể kéo dài hơn trong chương trình Flash Sale hoặc thời điểm lượng đơn tăng cao.'
  },
  {
    id: 'shipping-delivery-time',
    title: 'Chính sách vận chuyển - Thời gian giao hàng',
    href: '/shipping-policy',
    keywords: 'bao lâu nhận hàng nội thành tỉnh xa huyện đảo',
    content:
      'Thời gian giao hàng dự kiến: nội thành hoặc khu vực trung tâm 1 - 2 ngày làm việc; các tỉnh, thành phố khác 2 - 5 ngày làm việc; khu vực xa hoặc huyện đảo 4 - 7 ngày làm việc. Đây là thời gian dự kiến, có thể thay đổi do thời tiết, giao thông, tình trạng đơn hàng hoặc yếu tố ngoài khả năng kiểm soát của FashionHub.'
  },
  {
    id: 'shipping-cost',
    title: 'Chính sách vận chuyển - Phí vận chuyển',
    href: '/shipping-policy',
    keywords: 'phí ship vận chuyển miễn phí chi phí giao hàng',
    content:
      'Phí vận chuyển được hiển thị tại bước thanh toán trước khi khách xác nhận đặt hàng. Chi phí có thể thay đổi theo địa chỉ nhận hàng, trọng lượng và giá trị đơn hàng. Ưu đãi miễn hoặc hỗ trợ phí vận chuyển áp dụng theo điều kiện của từng chương trình.'
  },
  {
    id: 'shipping-delivery-issues',
    title: 'Chính sách vận chuyển - Giao nhận và thay đổi địa chỉ',
    href: '/shipping-policy',
    keywords: 'giao thất bại kiểm tra kiện hàng đổi địa chỉ giao lại hoàn về',
    content:
      'Khi nhận hàng, khách nên kiểm tra tình trạng bên ngoài của kiện hàng và đối chiếu số lượng kiện với thông tin đơn hàng. Đơn có thể được giao lại theo chính sách của đơn vị vận chuyển. Nếu khách cung cấp sai địa chỉ hoặc không thể nhận hàng sau nhiều lần liên hệ, đơn có thể được hoàn về FashionHub. Sau khi đơn đã bàn giao cho đơn vị vận chuyển, FashionHub có thể không thể thay đổi địa chỉ.'
  },
  {
    id: 'return-eligibility',
    title: 'Chính sách trả hàng - Điều kiện',
    href: '/refund-policy',
    keywords: 'điều kiện trả đổi hàng sản phẩm nguyên tem nhãn',
    content:
      'Sản phẩm trả hàng cần còn nguyên tình trạng ban đầu, chưa qua sử dụng, không bị hư hỏng do lỗi khách hàng và còn đầy đủ tem, nhãn, phụ kiện đi kèm nếu có. Sản phẩm trả về phải đúng sản phẩm mua trên FashionHub. Các trường hợp có thể yêu cầu hỗ trợ gồm nhận sai sản phẩm hoặc biến thể, lỗi nhà sản xuất, hư hỏng khi vận chuyển hoặc sản phẩm không đúng mô tả website.'
  },
  {
    id: 'return-deadline',
    title: 'Chính sách trả hàng - Thời hạn',
    href: '/refund-policy',
    keywords: 'bao nhiêu ngày hạn trả hoàn hàng deadline',
    content:
      'Khách cần gửi yêu cầu trả hàng trong vòng 7 ngày kể từ ngày đơn hàng được xác nhận giao thành công. Sau thời hạn này, FashionHub có thể từ chối yêu cầu nếu không có trường hợp đặc biệt được bộ phận hỗ trợ xác nhận.'
  },
  {
    id: 'return-exclusions',
    title: 'Chính sách trả hàng - Trường hợp không hỗ trợ',
    href: '/refund-policy',
    keywords: 'không được trả hàng đã dùng giặt mất tem bẩn',
    content:
      'Không hỗ trợ trả hàng đối với sản phẩm đã qua sử dụng hoặc có dấu hiệu đã giặt, tẩy; bị thay đổi, sửa chữa hoặc hư hỏng bởi khách; mất tem, nhãn hoặc phụ kiện; bị bẩn, có mùi hoặc hư hỏng do bảo quản không đúng cách; hoặc không thuộc đơn hàng mua tại FashionHub.'
  },
  {
    id: 'return-process',
    title: 'Chính sách trả hàng - Quy trình',
    href: '/refund-policy',
    keywords: 'quy trình yêu cầu gửi sản phẩm kiểm tra hoàn tiền',
    content:
      'Quy trình trả hàng gồm: gửi yêu cầu và thông tin đơn hàng; FashionHub kiểm tra, xác nhận; khách đóng gói và gửi sản phẩm theo hướng dẫn; FashionHub kiểm tra sản phẩm và tiến hành hoàn tiền nếu đủ điều kiện.'
  },
  {
    id: 'return-shipping-cost',
    title: 'Chính sách trả hàng - Chi phí',
    href: '/refund-policy',
    keywords: 'ai trả phí ship hàng lỗi giao sai vận chuyển',
    content:
      'Nếu sản phẩm bị lỗi, giao sai hoặc không đúng thông tin đặt hàng do FashionHub, FashionHub hỗ trợ chi phí trả hàng theo từng trường hợp. Với yêu cầu trả hàng theo nhu cầu cá nhân, khách có thể phải chi trả phí vận chuyển.'
  },
  {
    id: 'refund',
    title: 'Chính sách hoàn tiền',
    href: '/refund-policy',
    keywords: 'thời gian nhận tiền hoàn tiền tài khoản ngân hàng thanh toán',
    content:
      'Yêu cầu hoàn tiền được xử lý sau khi FashionHub nhận và kiểm tra sản phẩm trả về, nếu sản phẩm đáp ứng điều kiện. Đơn thanh toán online được hoàn theo phương thức hoặc quy trình hỗ trợ tương ứng. Đơn COD chỉ phát sinh hoàn tiền khi khách đã thanh toán và đơn đáp ứng điều kiện. Thời gian tiền về tài khoản có thể phụ thuộc ngân hàng hoặc đơn vị thanh toán; chính sách không nêu thời hạn hoàn tiền cố định.'
  },
  {
    id: 'sale-returns',
    title: 'Chính sách trả hàng - Flash Sale và khuyến mãi',
    href: '/refund-policy',
    keywords: 'flash sale sale khuyến mãi đổi trả hoàn hàng',
    content:
      'Sản phẩm Flash Sale hoặc khuyến mãi vẫn áp dụng chính sách trả hàng nếu đáp ứng đầy đủ điều kiện. Một số chương trình đặc biệt có thể có điều kiện riêng, được hiển thị cùng thông tin chương trình tại thời điểm mua.'
  },
  {
    id: 'payment-methods',
    title: 'Điều khoản - Phương thức thanh toán',
    href: '/terms',
    keywords: 'thanh toán COD tiền mặt online trực tuyến phương thức',
    content:
      'Các phương thức thanh toán được hỗ trợ hiển thị tại bước thanh toán, bao gồm thanh toán khi nhận hàng và thanh toán trực tuyến nếu được hỗ trợ. Hãy kiểm tra các phương thức đang khả dụng trên trang thanh toán.'
  },
  {
    id: 'order-cancellation',
    title: 'Điều khoản - Hủy đơn hàng',
    href: '/terms',
    keywords: 'hủy huỷ đơn hàng thay đổi trạng thái vận chuyển',
    content:
      'Khách có thể yêu cầu hủy đơn khi đơn vẫn ở trạng thái cho phép hủy. Sau khi đơn được xử lý hoặc bàn giao cho đơn vị vận chuyển, khả năng hủy có thể bị giới hạn.'
  },
  {
    id: 'product-information',
    title: 'Điều khoản - Thông tin sản phẩm',
    href: '/terms',
    keywords: 'màu sắc hình ảnh kích thước size sản phẩm',
    content:
      'FashionHub cố gắng đảm bảo thông tin sản phẩm, hình ảnh, kích thước, màu sắc và giá bán chính xác. Màu sản phẩm thực tế có thể khác biệt nhỏ do thiết bị hiển thị hoặc điều kiện ánh sáng. Giá và khuyến mãi áp dụng theo thông tin hiển thị tại thời điểm đặt hàng.'
  },
  {
    id: 'help-ordering',
    title: 'Trung tâm trợ giúp - Đặt hàng',
    href: '/help',
    keywords: 'cách đặt hàng mua giỏ biến thể đăng nhập',
    content:
      'Để đặt hàng, chọn sản phẩm và biến thể như màu sắc hoặc kích thước, thêm vào giỏ hàng, kiểm tra thông tin nhận hàng và phương thức thanh toán rồi xác nhận. FashionHub khuyến khích đăng nhập để quản lý đơn hàng và dùng đầy đủ tính năng tài khoản.'
  },
  {
    id: 'help-tracking',
    title: 'Trung tâm trợ giúp - Theo dõi đơn',
    href: '/help',
    keywords: 'theo dõi đơn hàng trạng thái đơn mua',
    content:
      'Khách có thể vào mục Đơn mua trong tài khoản để xem trạng thái và thông tin liên quan đến đơn hàng.'
  },
  {
    id: 'help-payment-failure',
    title: 'Trung tâm trợ giúp - Thanh toán trực tuyến',
    href: '/help',
    keywords: 'thanh toán lỗi thất bại trừ tiền chưa cập nhật',
    content:
      'Nếu thanh toán trực tuyến không thành công, khách có thể kiểm tra giao dịch hoặc thanh toán lại nếu đơn vẫn trong thời gian chờ. Nếu tiền đã bị trừ nhưng đơn chưa cập nhật, hãy liên hệ FashionHub để được kiểm tra.'
  },
  {
    id: 'privacy-data',
    title: 'Chính sách bảo mật - Thông tin khách hàng',
    href: '/privacy',
    keywords: 'bảo mật thông tin cá nhân dữ liệu tài khoản',
    content:
      'FashionHub có thể thu thập họ tên, số điện thoại, địa chỉ giao hàng, email, thông tin đơn hàng và giao dịch cùng một số thông tin kỹ thuật cần thiết. Thông tin được dùng để xử lý đơn hàng, xác nhận, hỗ trợ khách hàng, quản lý tài khoản, xử lý đổi trả, cải thiện dịch vụ và gửi thông báo liên quan.'
  }
];

const normalize = value =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();

const STOP_WORDS = new Set([
  'toi', 'minh', 'ban', 'shop', 'fashionhub', 'cho', 'cua', 'la',
  'va', 'co', 'the', 'nao', 'gi', 'khi', 'thi', 'mot', 'nhung',
  'cac', 've', 'voi', 'nay', 'do', 'ay', 'hom', 'truoc', 'sau',
  'hoi', 'giup', 'nhe', 'khong', 'duoc', 'bao', 'nhieu', 'chinh',
  'sach'
]);

const retrievePolicyDocuments = (query, limit = 3) => {
  const terms = [...new Set(
    normalize(query)
      .split(/[^\p{L}\p{N}]+/u)
      .filter(term => term.length >= 2 && !STOP_WORDS.has(term))
  )];

  if (!terms.length) return [];

  return POLICY_DOCUMENTS
    .map(document => {
      const searchableText = normalize(
        `${document.title} ${document.keywords} ${document.content}`
      );
      const score = terms.reduce(
        (total, term) =>
          total + (searchableText.includes(term) ? 1 : 0),
        0
      );

      return { document, score };
    })
    .filter(result => result.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ document }) => ({
      id: document.id,
      title: document.title,
      url: document.href,
      content: document.content
    }));
};

module.exports = {
  retrievePolicyDocuments
};
