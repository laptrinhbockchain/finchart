# Prompt thực thi

Áp dụng change OpenSpec `trading-workspace-ui-and-layouts` trong FinChart. Đọc AGENTS.md, proposal, design, specs và tasks trước khi sửa.

Thực hiện từng task theo thứ tự phụ thuộc. Giữ thanh chọn chính gồm danh mục, symbol và Add chart. Tách trang quản lý, tận dụng viewport, thêm kiểu giá và popup Indicator theo từng chart, dùng icon cho công cụ vẽ. Layout có tên lưu toàn bộ trạng thái khi bấm Save, độc lập với phiên tự lưu.

Giữ tương thích preset và backup cũ, đồng bộ thời gian, cache Binance và kiểm tra time scale rỗng. Chạy kiểm thử liên quan cho mỗi nhóm, đánh dấu task sau khi xác minh. Chạy test, typecheck, build và E2E cuối cùng, ghi riêng kết quả live và giới hạn truy cập. Không sửa phần ngoài phạm vi hoặc push khi chưa được yêu cầu.
