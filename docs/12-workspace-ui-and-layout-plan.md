# Kế hoạch giao diện và Layout FinChart

Tài liệu tổng hợp yêu cầu đã trao đổi và thứ tự triển khai. Change tương ứng nằm tại [trading-workspace-ui-and-layouts](../openspec/changes/trading-workspace-ui-and-layouts/proposal.md). Các điều khiển và Layout đã được triển khai trong workspace. Change OpenSpec lưu tiêu chí và trạng thái kiểm tra.

## Yêu cầu giao diện

- Tham khảo cách tổ chức của TradingView. Thanh chọn biểu đồ chính chỉ có danh mục tự tạo, Symbol và Add chart. Giữ tối đa bốn chart cùng một symbol, mỗi chart có timeframe riêng.
- Khi chọn danh mục, Symbol hiển thị các mã theo thứ tự trong danh mục, kèm sàn để phân biệt mã trùng tên. Khi chưa chọn danh mục, lấy danh sách từ nguồn đang chọn. Danh mục rỗng có trạng thái rõ ràng.
- Tách màn hình quản lý để chọn nguồn, quản lý danh mục, preset, sao lưu và chia sẻ nét vẽ. Giữ đường dẫn quay lại workspace và trạng thái đang làm việc.
- Tận dụng diện tích viewport cho chart. Điều khiển phải dùng được trên màn hình rộng và hẹp. Phạm vi này không yêu cầu bật chế độ toàn màn hình của trình duyệt.
- Mỗi chart có icon Add Indicator riêng. Popup cho chọn SMA, EMA, RSI, MACD, Bollinger Bands, ATR, Volume và tham số phù hợp. Mỗi chỉ báo có popup Settings để sửa tham số và màu, giữ chức năng ẩn, hiện và xóa.
- Mỗi chart chọn Candlestick, Line hoặc Area độc lập. Đề xuất Line và Area dùng giá đóng cửa.
- Thanh vẽ dọc dùng icon theo cách tổ chức của TradingView, có tooltip và tên hỗ trợ bàn phím. Giữ các công cụ vẽ, chỉnh sửa, undo và chia sẻ hiện có.

## Layout

- Lưu và mở nhiều Layout có tên. Giữ thao tác đổi tên, nhân bản, xóa và xác nhận khi ghi đè.
- Layout lưu symbol, số lượng và thứ tự chart, timeframe, kiểu giá, chỉ báo cùng tham số, nét vẽ và vùng thời gian đang xem. Nét vẽ đã lưu phải độc lập giữa các Layout.
- Chỉ cập nhật Layout có tên khi bấm Save. Phiên làm việc gần nhất vẫn tự lưu riêng. Khi mở Layout, khôi phục vùng thời gian sau khi dữ liệu sẵn sàng và giới hạn theo lịch sử thực có.
- Preset và backup cũ hợp lệ phải tiếp tục mở được. Dùng Candlestick và vùng thời gian mặc định cho trường thiếu.

## Lỗi và khoảng trống

| Vấn đề | Trạng thái | Việc cần làm |
|---|---|---|
| Thanh trên quá nhiều nút, tham số chỉ báo và công cụ vẽ chiếm diện tích | Đã triển khai | Quản lý riêng, popup chỉ báo, icon vẽ và bố cục theo viewport |
| Preset chỉ lưu tham chiếu nét vẽ và chưa lưu vùng thời gian hoặc kiểu giá | Đã triển khai | Layout phiên bản 2 lưu bản chụp độc lập; đọc preset phiên bản 1 với giá trị mặc định |
| Chọn Binance làm chart biến mất, console báo `Value is null` khi đồng bộ | Đã sửa ở `e199b43` | Giữ kiểm tra time scale rỗng và test chuyển nguồn |
| Nến Binance tải lại sau mỗi lần mở | Đã xử lý ở `e199b43` | Cache nến đóng trong IndexedDB, tải phần mới và giữ dữ liệu cũ khi refresh lỗi |

Cache `finchart-binance-candles` nằm trong trình duyệt theo origin, không nằm trong backup cấu hình. Cache không thay thế việc tải danh mục nguồn từ API cục bộ. Xóa dữ liệu trang web sẽ xóa cache. Chưa xác nhận khả năng truy cập dữ liệu cổ phiếu Việt Nam có quyền sử dụng, xem [release quality](11-release-quality.md).

## Thứ tự triển khai

1. Tách thanh chọn và màn hình quản lý, xử lý kích thước viewport và danh mục. Kiểm tra danh mục rỗng, mã trùng sàn và điều hướng.
2. Thêm kiểu giá và popup chỉ báo theo từng chart. Kiểm tra tham số sai, cập nhật chỉ báo và giữ nguyên chart khác.
3. Chuyển công cụ vẽ sang icon. Kiểm tra thao tác vẽ, chỉnh sửa, undo và bàn phím.
4. Mở rộng dữ liệu Layout, lưu bản chụp nét vẽ và vùng thời gian. Kiểm tra Save, mở lại, tự lưu phiên và tương thích backup cũ.
5. Chạy test, typecheck, build và E2E. Kiểm tra Binance thực tế khi có kết nối, ghi riêng phần bị chặn bởi nhà cung cấp.

Chi tiết từng đầu việc và tiêu chí kiểm tra nằm trong [tasks.md](../openspec/changes/trading-workspace-ui-and-layouts/tasks.md).

## Sử dụng

- Chọn Category và Symbol trên thanh chọn, hoặc dùng danh sách nguồn hiện tại khi không chọn danh mục. Chọn Management để đổi nguồn, quản lý danh mục, sao lưu và thiết lập chia sẻ nét vẽ.
- Trên mỗi chart, chọn Candlestick, Line hoặc Area. Bấm Indicators để thêm chỉ báo và đặt tham số. Bấm Settings trên chỉ báo để sửa và Apply.
- Dùng thanh icon bên trái chart để chọn công cụ vẽ. Di chuột để xem tên công cụ. Có thể dùng Tab và Enter để chọn. Undo hoàn tác thao tác vẽ.
- Bấm Save trên thanh Layout để lưu. Khi chưa có Layout, nhập tên. Chọn Working session để tạo Layout khác từ trạng thái hiện tại. Chọn tên Layout để mở bản đã lưu. Các chỉnh sửa chỉ cập nhật Layout khi bấm Save. Phiên làm việc gần nhất tự lưu riêng.
- Layout lưu nguồn và symbol, thứ tự chart, timeframe, kiểu giá, chỉ báo, nét vẽ và vùng thời gian. Vùng thời gian được giới hạn theo dữ liệu hiện có khi mở. Preset cũ dùng Candlestick và vùng mặc định.

## Kết quả kiểm tra

- Kiểm thử đơn vị, kiểm tra kiểu, build và kiểm thử trình duyệt bằng Chrome được chạy qua `npm run verify` với `PLAYWRIGHT_CHANNEL=chrome`.
- Kiểm tra OpenSpec bằng `openspec validate trading-workspace-ui-and-layouts --strict`.
- API cục bộ trả HTTP 200 và hai nến lịch sử ngày cho Binance BTCUSDT, OKX BTC-USDT và Bybit BTCUSDT. Kiểm tra này không xác nhận khả năng phục hồi WebSocket khi mất kết nối.
- SSI vẫn bị chặn do chưa xác minh thông tin đăng nhập, quyền dữ liệu, phạm vi sàn và quy ước điều chỉnh giá. Các bài kiểm thử dùng dữ liệu mẫu không xác nhận dữ liệu SSI trực tiếp.
- Build có cảnh báo kích thước chunk JavaScript vượt 500 kB sau minify.
