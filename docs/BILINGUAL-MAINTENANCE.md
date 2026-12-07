# Bilingual maintenance / Bảo trì hồ sơ song ngữ

## Edit records / Cập nhật dữ liệu gốc

- Add a publication to `data/publications.json` once. Use its stable `id` for the Vietnamese display title in `data/locales/vi/publication-titles.json`. Put the translated summary, terms and display labels in `publications.json` under the locale directory. Keep acceptance, presentation and proceedings statuses separate. For example, the official English title and author order for `paper-02` are used for citation export in both languages.
- Thêm dự án một lần trong `data/projects.json`. Giữ nguyên `id`, `slug`, quan hệ nghiên cứu, giới hạn tiếp cận và URL nguồn. Thêm nội dung tiếng Việt theo các chuỗi gốc vào `data/locales/vi/project-<id>.json`. Hồ sơ `marketlab-vn30` dùng chung bảng, khóa và quan hệ cơ sở dữ liệu. Chỉ mô tả trách nhiệm của từng bảng bằng tiếng Việt.
- Update facts once in the canonical registries. English prose lives in the canonical records or shared Astro views. If you edit an English phrase, update its Vietnamese overlay key and translation together. For date or metric changes, confirm the underlying record is authorized before regenerating either edition.
- Nhãn tương tác dùng bản dịch dựng sẵn trong HTML. Không tải toàn bộ từ điển xuống trình duyệt. `src/lib/routes.ts` định nghĩa các trang tĩnh. Các hồ sơ dự án lấy đường dẫn từ registry. Khi thêm một trang, đăng ký đường dẫn tại đây để có đường dẫn tiếng Việt và mục sitemap tương ứng.

- For coursework, add the English label under a stable ID in `data/coursework.json`, then reference the ID from the institution in `data/education.json`. Add the Vietnamese label in `data/locales/vi/background.json`. Chỉ cập nhật danh sách học phần khi có căn cứ về đúng trường đào tạo. Giữ thông tin điểm và hồ sơ học tập ở chế độ riêng tư.

## Regenerate / Tạo lại tài liệu và hình minh họa

Install the locked dependencies with `npm ci` and install Playwright Chromium on systems without the configured Chrome. Trên Windows PowerShell, dùng `npm.cmd` nếu trình bao chặn `npm.ps1`. Giữ mã hóa UTF-8 khi biên tập hoặc chuyển chuỗi tiếng Việt giữa các công cụ.

```sh
npm run report
npm run build
npm run cv
npm run check
npm run lint
npm run links
npm run test:i18n
npm run test:release
npm run test:engineering
npm run test:privacy
npm run test:consistency
npm test
```

`build` regenerates both GitHub READMEs and the language variants of the network, research and project illustrations. Keep translated SVG labels concise and inspect the rendered viewBox in narrow layouts. `cv` prints the English and Vietnamese Academic CV, Engineering CV and Research Statement from their existing HTML views and generates both social preview images. The former PDF paths stay available as English aliases.

`report` dựng hai bản công khai từ `data/vnfinlake_report.json` và `data/locales/vi/technical-report.json`, sau đó cập nhật SHA-256 trong hồ sơ VNFinLake. Chỉ dùng nội dung công khai đã duyệt. Không đưa báo cáo gốc, dữ liệu thị trường hạn chế hoặc hồ sơ nội bộ vào nhánh website. Kiểm tra từng trang PDF, liên kết, chữ tiếng Việt và phạm vi số liệu trước khi commit.

## Release / Phát hành

The approved commit and its reviewed PDF bytes are the release unit. The validation workflow does not deploy Pages. Deploy the exact approved revision with the existing manual Pages workflow, then verify the published English and Vietnamese routes, document hashes, sitemap, GitHub README and privacy probes.

Chỉ phát hành sau khi chủ sở hữu duyệt bản xem trước. Việc phát hành website không đồng thời cho phép phát hành mã nguồn VNFinLake, đổi quyền truy cập kho dữ liệu hoặc sửa cài đặt GitHub.
