# Kế hoạch giao diện và Layout FinChart

Tài liệu tổng hợp yêu cầu đã trao đổi và thứ tự triển khai. Change tương ứng nằm tại [trading-workspace-ui-and-layouts](../openspec/changes/trading-workspace-ui-and-layouts/proposal.md). Các điều khiển và Layout đã được triển khai trong workspace. Change OpenSpec lưu tiêu chí và trạng thái kiểm tra.

## Yêu cầu giao diện

- Tham khảo cách tổ chức của TradingView. Thanh chọn biểu đồ chính chỉ có danh mục tự tạo, Symbol và Add chart. Giữ tối đa bốn chart cùng một symbol, mỗi chart có timeframe riêng.
- Khi chọn danh mục, Symbol hiển thị các mã theo thứ tự trong danh mục, kèm sàn để phân biệt mã trùng tên. Khi chưa chọn danh mục, lấy danh sách từ nguồn đang chọn. Danh mục rỗng có trạng thái rõ ràng.
- Tách màn hình quản lý để chọn nguồn, quản lý danh mục và chia sẻ nét vẽ. Giữ đường dẫn quay lại workspace và trạng thái đang làm việc.
- Tận dụng diện tích viewport cho chart. Điều khiển phải dùng được trên màn hình rộng và hẹp. Phạm vi này không yêu cầu bật chế độ toàn màn hình của trình duyệt.
- Mỗi chart có icon Add Indicator riêng. Popup cho chọn SMA, EMA, RSI, MACD, Bollinger Bands, ATR, Volume và tham số phù hợp. Mỗi chỉ báo có popup Settings để sửa tham số và màu, giữ chức năng ẩn, hiện và xóa.
- Mỗi chart chọn Candlestick, Line hoặc Area độc lập. Đề xuất Line và Area dùng giá đóng cửa.
- Thanh vẽ dọc dùng icon theo cách tổ chức của TradingView, có tooltip và tên hỗ trợ bàn phím. Giữ các công cụ vẽ, chỉnh sửa, undo và chia sẻ hiện có.

## Tự lưu workspace

- Tự lưu phiên làm việc hiện tại vào IndexedDB khi cấu hình chart, chỉ báo, nét vẽ hoặc vùng thời gian thay đổi.
- Khôi phục phiên gần nhất sau khi tải lại ứng dụng, không cần nút Save hay Layout có tên.
- Không cung cấp chức năng nhập hoặc export backup.
- Dữ liệu preset cũ có thể còn trong IndexedDB, nhưng không còn giao diện mở và quản lý preset.

## Lỗi và khoảng trống

| Vấn đề | Trạng thái | Việc cần làm |
|---|---|---|
| Thanh trên quá nhiều nút, tham số chỉ báo và công cụ vẽ chiếm diện tích | Đã triển khai | Quản lý riêng, popup chỉ báo, icon vẽ và bố cục theo viewport |
| Phiên làm việc phải khôi phục cấu hình mới nhất | Đã triển khai | Tự lưu phiên bản 2, gồm kiểu giá, vùng thời gian và bản chụp nét vẽ |
| Chọn Binance làm chart biến mất, console báo `Value is null` khi đồng bộ | Đã sửa ở `e199b43` | Giữ kiểm tra time scale rỗng và test chuyển nguồn |
| Nến Binance tải lại sau mỗi lần mở | Đã xử lý ở `e199b43` | Cache nến đóng trong IndexedDB, tải phần mới và giữ dữ liệu cũ khi refresh lỗi |

Cache `finchart-binance-candles` nằm riêng trong trình duyệt theo origin. Cache không thay thế việc tải danh mục nguồn từ API cục bộ. Xóa dữ liệu trang web sẽ xóa cache. Chưa xác nhận khả năng truy cập dữ liệu cổ phiếu Việt Nam có quyền sử dụng, xem [release quality](11-release-quality.md).

## Thứ tự triển khai

1. Tách thanh chọn và màn hình quản lý, xử lý kích thước viewport và danh mục. Kiểm tra danh mục rỗng, mã trùng sàn và điều hướng.
2. Thêm kiểu giá và popup chỉ báo theo từng chart. Kiểm tra tham số sai, cập nhật chỉ báo và giữ nguyên chart khác.
3. Chuyển công cụ vẽ sang icon. Kiểm tra thao tác vẽ, chỉnh sửa, undo và bàn phím.
4. Mở rộng dữ liệu phiên làm việc, lưu bản chụp nét vẽ và vùng thời gian. Kiểm tra tự lưu và tải lại.
5. Chạy test, typecheck, build và E2E. Kiểm tra Binance thực tế khi có kết nối, ghi riêng phần bị chặn bởi nhà cung cấp.

Chi tiết từng đầu việc và tiêu chí kiểm tra nằm trong [tasks.md](../openspec/changes/trading-workspace-ui-and-layouts/tasks.md).

## Sử dụng

- Chọn Category và Symbol trên thanh chọn, hoặc dùng danh sách nguồn hiện tại khi không chọn danh mục. Chọn Management để đổi nguồn, quản lý danh mục và thiết lập chia sẻ nét vẽ.
- Trên mỗi chart, chọn Candlestick, Line hoặc Area. Bấm Indicators để thêm chỉ báo và đặt tham số. Bấm Settings trên chỉ báo để sửa và Apply.
- Dùng thanh icon bên trái chart để chọn công cụ vẽ. Di chuột để xem tên công cụ. Có thể dùng Tab và Enter để chọn. Undo hoàn tác thao tác vẽ.
- Workspace tự lưu nguồn và symbol, thứ tự chart, timeframe, kiểu giá, chỉ báo, nét vẽ và vùng thời gian. Khi mở lại ứng dụng, phiên gần nhất được khôi phục và vùng thời gian được giới hạn theo dữ liệu hiện có.

## Kết quả kiểm tra

- Kiểm thử đơn vị, kiểm tra kiểu, build và kiểm thử trình duyệt bằng Chrome được chạy qua `npm run verify` với `PLAYWRIGHT_CHANNEL=chrome`.
- Kiểm tra OpenSpec bằng `openspec validate trading-workspace-ui-and-layouts --strict`.
- API cục bộ trả HTTP 200 và 10 nến ngày cho Binance BTCUSDT, OKX BTC-USDT, Bybit BTCUSDT và mã SSI trong smoke kiểm tra chỉ đọc. Kiểm tra này không xác nhận khả năng phục hồi WebSocket khi mất kết nối hoặc toàn bộ lịch sử của từng nguồn.
- Tài khoản SSI cấu hình đã được xác nhận có quyền Market Data và trả dữ liệu giá điều chỉnh. API tiếp tục giữ thông tin xác thực ở local service và áp dụng cổng xác minh nguồn.
- Vite chia mã thành các chunk riêng cho React, chart, indicators và storage. Các chunk JavaScript đều dưới 500 kB và build không còn cảnh báo kích thước chunk.
