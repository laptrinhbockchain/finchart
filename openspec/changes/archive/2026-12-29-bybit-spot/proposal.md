# Proposal

## Why

FinChart đã hỗ trợ dữ liệu Spot từ Binance và OKX nhưng chưa có Bybit. Thêm Bybit giúp người dùng chọn dữ liệu công khai của venue này trong cùng workspace, giữ nguyên danh tính thị trường và trạng thái lỗi.

## What Changes

- Thêm provider Bybit Spot cho discovery, lịch sử phân trang và cập nhật nến trực tiếp.
- Chuẩn hóa interval, OHLCV và cờ xác nhận của Bybit theo hợp đồng domain; tổng hợp 3D theo anchor UTC chung.
- Thêm Bybit Spot vào lựa chọn nguồn của workspace và hiển thị trạng thái provider.
- Bổ sung fixtures, kiểm thử adapter, kiểm thử trình duyệt và tài liệu vận hành.

## Capabilities

### New Capabilities
- `bybit-spot-provider`: Cung cấp instrument, lịch sử và stream candle Bybit Spot với ranh giới timeframe và lỗi được chuẩn hóa.

### Modified Capabilities
- `multi-timeframe-charts`: Cho phép chọn Bybit Spot và giữ nguồn đã chọn khi provider trả lỗi.

## Impact

- `apps/api`: adapter REST/WebSocket Bybit và đăng ký provider.
- `apps/web`: lựa chọn Bybit Spot và hiển thị instrument/trạng thái.
- `docs/09-market-data-service.md`: endpoint, quy tắc timeframe, volume và lệnh chạy.
- `openspec/specs`: thêm provider spec và cập nhật capability workspace.
