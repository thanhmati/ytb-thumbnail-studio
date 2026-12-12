# Thumbnail Studio for YouTube (Chrome Extension MV3)

Chrome Extension giúp chỉnh sửa và cập nhật hàng loạt thumbnail **ngay bên trong YouTube Studio** — **không cần cấu hình Google OAuth hay API key**, hỗ trợ song ngữ **Tiếng Việt / English**.

Phát triển bởi **Đỗ Tấn Thành** — [Lập trình FullStack](https://www.youtube.com/@laptrinhfullstack).

## Tính năng chính

- **Không cần đăng nhập API / OAuth**: Dùng trực tiếp phiên YouTube Studio bạn đang mở. Tự động nạp ảnh và bấm Lưu ở tab nền cho cả 1 video lẫn hàng loạt.
- **Tích hợp trực tiếp YouTube Studio**:
  - Nút **`✎ Sửa` / `✎ Edit`** gắn trực tiếp trên từng dòng video ở *Nội dung của kênh* và trang *Chi tiết video*.
  - Chọn nhiều checkbox video → thanh nổi **`✎ Sửa Thumbnail hàng loạt`** hiện ở cuối màn hình.
  - Mở **Modal trình chỉnh sửa lớn** đè trực tiếp lên YouTube Studio và tự làm mới ảnh thumbnail trên danh sách sau khi lưu.
- **Trình chỉnh sửa Canvas 1280×720 (16:9)**:
  - Mở lên sạch trơn giữ nguyên ảnh thumbnail hiện tại của video (hoặc đổi sang ảnh riêng, màu đơn, Gradient + lớp phủ tối nền).
  - Thêm chữ (6 font tiếng Việt đóng gói offline: `Be Vietnam Pro`, `Montserrat`, `Oswald`, `Anton`, `Roboto`, `JetBrains Mono`), nhãn số tập, khối trang trí, logo/ảnh phụ (upload hoặc `Ctrl/Cmd+V`), snap căn giữa, Undo/Redo.
  - **Vùng an toàn Timestamp** và **Xem trước kiểu YouTube Desktop & Mobile**.
- **Chế độ Hàng loạt (Bulk Edit)**:
  - Hỗ trợ biến động `{{shortTitle}}`, `{{title}}`, `{{series}}`, `{{ep}}`, `{{ep2}}`, số tập bắt đầu, đảo ngược thứ tự, kéo-thả sắp xếp, và tùy chỉnh chữ riêng cho từng video.
- **Thư viện Template & Lịch sử theo `videoId`**:
  - Lưu template cá nhân, Export/Import JSON và tự lưu bản thiết kế các layer cho từng video cục bộ trong trình duyệt.
- **Song ngữ VI / EN**: Tự nhận theo ngôn ngữ trình duyệt + nút chuyển nhanh VI / EN trên thanh tiêu đề & Popup.

---

## Cài đặt thử nghiệm (Load Unpacked)

```bash
pnpm install
pnpm build
```

1. Mở `chrome://extensions`, bật **Developer mode**.
2. Bấm **Load unpacked** và chọn thư mục **`dist/`**.
3. Mở `https://studio.youtube.com` và dùng ngay!

---

## Đóng gói & Publish lên Chrome Web Store

1. **Chạy lệnh tạo file `.zip` chuẩn nộp Store**:
   ```bash
   pnpm zip
   ```
   File đầu ra nằm tại `release/thumbnail-studio-for-youtube-v1.0.0.zip`.
2. **Host trang Privacy Policy miễn phí**:
   - Đẩy repo này lên GitHub (public) → vào **Settings → Pages** → chọn Source: branch `main`, folder `/docs` → Save.
   - URL Privacy Policy sẽ có dạng: `https://<username>.github.io/<repo>/privacy-policy.html`.
3. **Nộp lên Chrome Web Store Developer Dashboard**:
   - Đăng ký tài khoản Developer tại [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (lệ phí \$5 một lần duy nhất).
   - Upload file `.zip` vừa tạo.
   - Copy toàn bộ nội dung mô tả, giải trình quyền và khai báo Privacy từ [CHROMEWEBSTORE.md](file:///Users/thanhdo/Documents/Project/ytb-extension/CHROMEWEBSTORE.md) vào các trường tương ứng và chụp ít nhất 1 ảnh màn hình kích thước `1280×800`.
