# Delivery outcomes

## Responsive AI chat workspace UI
- [x] Bố cục ứng dụng chat responsive với sidebar và khu vực hội thoại chính.
- [x] Thiết kế visual đen, trắng và cam với phong cách hiện đại, tương phản cao và các hiệu ứng hover/focus mượt.

## Gemini chat integration
- [x] Gửi tin nhắn tới backend server-side và nhận phản hồi thật từ Gemini qua `GEMINI_API_KEY`.
- [x] Hỗ trợ hội thoại nhiều lượt, trạng thái đang suy nghĩ, Enter để gửi và Shift + Enter để xuống dòng.
- [x] Tự động cuộn tới tin nhắn mới nhất và chặn gửi trùng trong lúc đang xử lý.
- [x] Render Markdown/GFM gồm đoạn văn, danh sách, link và code block.
- [x] Xử lý tin nhắn rỗng, lỗi mạng, lỗi AI và rate limit với thông báo an toàn.
- [x] Cho phép bắt đầu cuộc trò chuyện mới.

## Security boundary
- [x] API key chỉ tồn tại ở backend/Render, không nằm trong frontend bundle hoặc Git.
- [x] Backend giới hạn độ dài tin nhắn, số lượng lịch sử và tần suất request.
- [x] Loại bỏ lời chào hardcode dùng tên cá nhân khỏi giao diện.
