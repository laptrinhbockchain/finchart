# Kế hoạch giao diện và Layout FinChart

Tài liệu tổng hợp yêu cầu đã trao đổi và thứ tự triển khai. Change tương ứng nằm tại [trading-workspace-ui-and-layouts](../openspec/changes/trading-workspace-ui-and-layouts/proposal.md). Phần giao diện và Layout vẫn chờ triển khai.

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
| Thanh trên quá nhiều nút, tham số chỉ báo và công cụ vẽ chiếm diện tích | Chưa xử lý | Tách quản lý, dùng popup và icon, kiểm tra kích thước màn hình |
| Preset chỉ lưu tham chiếu nét vẽ và chưa lưu vùng thời gian hoặc kiểu giá | Chưa đáp ứng Layout đầy đủ | Lưu bản chụp độc lập, kiểm tra mở lại hai Layout và dữ liệu cũ |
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
