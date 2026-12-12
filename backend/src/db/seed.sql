-- ============================================================================
-- CyberCoreTechShop Seed Data (34 sản phẩm linh kiện từ index.html)
-- Idempotent seed script
-- ============================================================================

INSERT INTO categories (slug, name, description) VALUES
  ('linh-kien-chu-dong', 'Linh kiện chủ động', 'IC, Diode, Transistor, Thyristor, Optocoupler, cảm biến tích hợp.'),
  ('linh-kien-thu-dong', 'Linh kiện thụ động', 'Điện trở, biến trở, tụ điện, cuộn cảm, cầu chì, relay.'),
  ('cong-ket-noi', 'Cổng kết nối', 'Đế IC, đầu nối nguồn, mạch nạp/chuyển đổi USB-UART, cổng bảo vệ USB-HDMI.'),
  ('mach-dien-module', 'Mạch điện - Module', 'Mạch chuyển đổi, module cảm biến, màn hình LCD/OLED, kit vi điều khiển, SBC.')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description;

-- 34 sản phẩm trích từ CyberCoreTechShop/index.html
INSERT INTO products (
  category_id, slug, name, brand, price, sale_price, warranty_months,
  image_url, is_freeship, is_new, is_bestseller, specs, description
)
SELECT c.id, v.slug, v.name, v.brand, v.price, v.sale_price, v.warranty_months,
       v.image_url, v.is_freeship, v.is_new, v.is_bestseller, v.specs::jsonb, v.description
FROM (
  VALUES
    -- Nhóm Sale (11 sản phẩm)
    ('linh-kien-chu-dong', 'cd4511', 'CD4511', 'Texas Instruments', 34000, 30000, 12, 'imgs/pic_1.jpg', FALSE, FALSE, FALSE, '{"section":"sale","package":"DIP-16 / SOP-16","voltage":"3V - 18V"}', 'IC giải mã BCD sang LED 7 đoạn có chốt dữ liệu, dùng trong mạch hiển thị số.'),
    ('mach-dien-module', 'yynmos-1', 'YYNMOS-1', 'VinaSemi', 23000, 20000, 12, 'imgs/pic_2.jpg', FALSE, FALSE, FALSE, '{"section":"sale","voltage":"5V - 36V DC","current":"15A (max 30A)"}', 'Module kích Mosfet công suất 1 kênh hỗ trợ tín hiệu PWM điều khiển động cơ/đèn LED.'),
    ('mach-dien-module', 'grove-lcd-1602', 'Grove LCD-1602', 'Seeed Studio', 113000, 100000, 12, 'imgs/pic_3.jpg', FALSE, FALSE, FALSE, '{"section":"sale","interface":"I2C","display":"16x2 ký tự"}', 'Màn hình LCD 16x2 giao tiếp I2C chuẩn Grove, cắm nhanh không cần hàn nhiều dây.'),
    ('linh-kien-chu-dong', 'el817', 'EL817', 'VinaSemi', 39000, 30000, 12, 'imgs/pic_4.jpg', FALSE, FALSE, FALSE, '{"section":"sale","isolation":"5000Vrms","package":"DIP-4 / SMD-4"}', 'Optocoupler cách ly quang EL817 bảo vệ vi điều khiển khỏi xung nhiễu tải công suất.'),
    ('linh-kien-chu-dong', 'apds-9900', 'APDS-9900', 'Texas Instruments', 55000, 45000, 12, 'imgs/pic_5.jpg', FALSE, FALSE, FALSE, '{"section":"sale","interface":"I2C","function":"Tiệm cận & ánh sáng"}', 'Cảm biến tiệm cận kỹ thuật số và cường độ ánh sáng môi trường giao tiếp I2C.'),
    ('linh-kien-chu-dong', 're200b', 'RE200B', 'Rạng Đông', 13000, 7000, 12, 'imgs/pic_6.jpg', FALSE, FALSE, FALSE, '{"section":"sale","type":"PIR Pyroelectric","package":"TO-5"}', 'Cảm biến hồng ngoại thụ động PIR RE200B chuyên dùng cho đèn tự động và báo trộm.'),
    ('mach-dien-module', 'gy-63-ms5611', 'GY-63 MS5611', 'VinaSemi', 130000, 120000, 12, 'imgs/pic_7.jpg', FALSE, FALSE, FALSE, '{"section":"sale","interface":"I2C / SPI","resolution":"10cm độ cao"}', 'Module cảm biến áp suất khí quyển và đo độ cao độ chính xác cao MS5611.'),
    ('mach-dien-module', 'lcd-1602', 'LCD 1602', 'VinaSemi', 35000, 30000, 12, 'imgs/pic_8.jpg', FALSE, FALSE, FALSE, '{"section":"sale","display":"16x2 ký tự","voltage":"5V"}', 'Màn hình LCD 1602 phổ thông hiển thị 2 dòng x 16 ký tự cho Arduino, PIC, STM32.'),
    ('cong-ket-noi', 'usbulc6-2m6', 'USBULC6-2M6', 'Schneider Electric', 65000, 55000, 12, 'imgs/pic_9.jpg', FALSE, FALSE, FALSE, '{"section":"sale","package":"SOT-23-6L","protection":"ESD USB 2.0"}', 'IC chống tĩnh điện ESD bảo vệ đường truyền dữ liệu tốc độ cao USB 2.0.'),
    ('linh-kien-chu-dong', 'fep30gp-e3-45', 'FEP30GP-E3/45', 'VinaSemi', 61000, 45000, 12, 'imgs/pic_10.jpg', FALSE, FALSE, FALSE, '{"section":"sale","current":"30A","voltage":"400V"}', 'Diode chỉnh lưu xung phục hồi nhanh đôi cathode chung 30A 400V.'),
    ('linh-kien-thu-dong', 'tq2', 'TQ2', 'Schneider Electric', 18500, 10000, 12, 'imgs/pic_11.jpg', FALSE, FALSE, FALSE, '{"section":"sale","coil":"5V / 12V","contacts":"DPDT 2A"}', 'Relay tín hiệu thu nhỏ 2 cặp tiếp điểm dùng trong mạch viễn thông và điều khiển.'),

    -- Nhóm Free Ship (11 sản phẩm)
    ('linh-kien-chu-dong', 'bav99lt1g', 'BAV99LT1G', 'VinaSemi', 6000, 3000, 12, 'imgs/treeship_pic_1.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","package":"SOT-23","voltage":"70V 200mA"}', 'Cặp diode chuyển mạch tốc độ cao mắc nối tiếp đóng gói SOT-23.'),
    ('mach-dien-module', 'e180-zg120b-tb', 'E180-ZG120B-TB', 'Ebyte', 375000, 355000, 12, 'imgs/treeship_pic_2.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","protocol":"ZigBee 3.0 2.4GHz","interface":"USB Test Board"}', 'Kit thử nghiệm thu phát không dây ZigBee 3.0 cổng USB sẵn anten tích hợp.'),
    ('mach-dien-module', 'mach-cau-h', 'Mạch Cầu H', 'VinaSemi', 60000, 50000, 12, 'imgs/treeship_pic_3.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","driver":"Cầu H công suất","voltage":"5V - 24V"}', 'Module cầu H điều khiển tốc độ và đảo chiều động cơ DC cho xe robot.'),
    ('cong-ket-noi', 'ft232', 'FT232', 'Proskit', 125000, 110000, 12, 'imgs/treeship_pic_4.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","interface":"USB to UART TTL","logic":"3.3V / 5V"}', 'Mạch chuyển đổi USB sang UART TTL sử dụng chip FT232RL ổn định, hỗ trợ nạp code.'),
    ('mach-dien-module', 'mosfet-cap-nhiet', 'Mosfet Cấp Nhiệt', 'MPE', 79000, 65000, 12, 'imgs/treeship_pic_5.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","application":"Bàn nhiệt / Tải DC","voltage":"12V - 24V"}', 'Module Mosfet công suất cao kèm tản nhiệt lớn điều khiển bàn nhiệt máy in 3D.'),
    ('cong-ket-noi', 'cp2102', 'CP2102', 'Proskit', 189000, 160000, 12, 'imgs/treeship_pic_6.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","interface":"USB to UART","logic":"3.3V / 5V"}', 'Mạch chuyển đổi USB sang UART TTL CP2102 nhỏ gọn tương thích ESP32/ESP8266.'),
    ('mach-dien-module', 'bmx055-imu', 'BMX055 IMU', 'Texas Instruments', 98000, 80000, 12, 'imgs/treeship_pic_7.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","dof":"9 trục IMU","interface":"I2C / SPI"}', 'Module cảm biến quán tính 9 trục (gia tốc, con quay hồi chuyển, từ kế).'),
    ('mach-dien-module', 'udoo-neo-bs', 'UDOO NEO BS', 'UDOO', 1689000, 1550000, 12, 'imgs/treeship_pic_8.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","cpu":"NXP i.MX6SX","ram":"512MB / 1GB"}', 'Máy tính nhúng UDOO NEO kết hợp ARM Cortex-A9 chạy Linux và Cortex-M4 tương thích Arduino.'),
    ('mach-dien-module', 'roc-rk3328-cc', 'ROC-RK3328-CC', 'Firefly', 1399000, 1250000, 12, 'imgs/treeship_pic_9.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","cpu":"Quad-Core Cortex-A53","video":"4K HDMI"}', 'Bo mạch máy tính nhúng Renegade ROC-RK3328-CC hỗ trợ Linux/Android và USB 3.0.'),
    ('mach-dien-module', 'msp-exp430g2', 'MSP-EXP430G2', 'Texas Instruments', 248000, 220000, 12, 'imgs/treeship_pic_10.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","mcu":"MSP430 LaunchPad","debugger":"Tích hợp USB"}', 'Kit phát triển chính hãng TI MSP430G2 LaunchPad tích hợp mạch nạp và gỡ lỗi.'),
    ('mach-dien-module', 'drv8833-mini', 'DRV8833 Mini', 'Texas Instruments', 12000, 8000, 12, 'imgs/treeship_pic_11.jpg', TRUE, FALSE, FALSE, '{"section":"freeship","channels":"2 kênh 1.5A","voltage":"2.7V - 10.8V"}', 'Module điều khiển 2 động cơ DC hoặc 1 động cơ bước cỡ nhỏ DRV8833 siêu gọn.'),

    -- Nhóm Mới & Bán Chạy (12 sản phẩm)
    ('linh-kien-chu-dong', 'cd4066bm-ic', 'CD4066BM IC', 'Texas Instruments', 3000, NULL, 12, 'imgs/product_1.jpg', FALSE, TRUE, FALSE, '{"section":"new","package":"SOP-14","function":"4 công tắc tương tự"}', 'IC 4 kênh công tắc tương tự hai chiều tốc độ cao CD4066BM.'),
    ('mach-dien-module', 'kitpic-16f', 'KITPIC 16F', 'VinaSemi', 1300000, NULL, 12, 'imgs/product_2.jpg', FALSE, TRUE, FALSE, '{"section":"new","mcu":"PIC16F đa năng","peripherals":"LCD, LED, Relay, RS232"}', 'Bộ kit học tập và phát triển toàn diện dòng vi điều khiển PIC16F kèm nhiều ngoại vi.'),
    ('mach-dien-module', 'lcd-oled', 'LCD OLED', 'VinaSemi', 61000, NULL, 12, 'imgs/product_7.jpg', FALSE, FALSE, TRUE, '{"section":"bestseller","size":"0.96 inch 128x64","interface":"I2C / SPI"}', 'Màn hình OLED 0.96 inch độ tương phản cao, tiêu thụ điện năng cực thấp.'),
    ('mach-dien-module', 'nano-pi-m1-kit', 'Nano Pi M1 Kit', 'FriendlyARM', 500000, NULL, 12, 'imgs/product_3.jpg', FALSE, TRUE, FALSE, '{"section":"new","cpu":"Allwinner H3 Quad-Core","ram":"512MB/1GB"}', 'Kit máy tính nhúng NanoPi M1 nhỏ gọn hỗ trợ Ubuntu Core và Debian.'),
    ('mach-dien-module', 'raspberry-pi-5', 'Raspberry Pi 5', 'Raspberry Pi', 167000, NULL, 12, 'imgs/product_8.jpg', FALSE, FALSE, TRUE, '{"section":"bestseller","series":"Pi 5 Accessory / Kit","interface":"PCIe / GPIO 40-pin"}', 'Phiên bản / gói mở rộng Raspberry Pi 5 hiệu năng cao cho dự án AIoT & nhúng.'),
    ('linh-kien-thu-dong', 'smd-1808', 'SMD 1808', 'MPE', 2000, NULL, 12, 'imgs/product_9.jpg', FALSE, FALSE, TRUE, '{"section":"bestseller","package":"1808 SMD","type":"Cầu chì dán"}', 'Cầu chì bảo vệ quá dòng dạng dán SMD kích thước chuẩn 1808.'),
    ('linh-kien-chu-dong', 'mcr708a1', 'MCR708A1', 'VinaSemi', 22000, NULL, 12, 'imgs/product_4.jpg', FALSE, TRUE, FALSE, '{"section":"new","type":"Thyristor SCR","rating":"4A 600V"}', 'Thyristor điều khiển pha MCR708A1 chịu dòng 4A, điện áp 600V.'),
    ('mach-dien-module', 'orange-pi-2g-iot', 'Orange Pi 2G-IOT', 'Orange Pi', 299000, NULL, 12, 'imgs/product_5.jpg', FALSE, TRUE, FALSE, '{"section":"new","connectivity":"2G GSM/GPRS + WiFi + BT","ram":"256MB"}', 'Bo mạch Orange Pi 2G-IoT tích hợp sẵn module GSM/GPRS, WiFi và Bluetooth cho ứng dụng IoT.'),
    ('mach-dien-module', 'motorbit-driver', 'MotorBit Driver', 'Proskit', 303000, NULL, 12, 'imgs/product_10.jpg', FALSE, FALSE, TRUE, '{"section":"bestseller","compatible":"BBC micro:bit","channels":"4 DC / 8 Servo"}', 'Bo mở rộng điều khiển động cơ DC và servo chuyên dụng cho micro:bit.'),
    ('mach-dien-module', 'pic16f877a-kit', 'PIC16F877A KIT', 'VinaSemi', 260000, NULL, 12, 'imgs/product_6.jpg', FALSE, TRUE, FALSE, '{"section":"new","mcu":"PIC16F877A DIP-40","clock":"20MHz"}', 'Kit thực hành vi điều khiển PIC16F877A kèm thạch anh, cổng ICSP và hàng rào chân cắm.'),
    ('mach-dien-module', 'asus-tinker-edge-t', 'ASUS Tinker Edge T', 'ASUS', 4850000, NULL, 12, 'imgs/product_11.jpg', FALSE, FALSE, TRUE, '{"section":"bestseller","npu":"Google Edge TPU 4 TOPS","cpu":"NXP i.MX 8M"}', 'Máy tính nhúng AI ASUS Tinker Edge T tích hợp Google Coral Edge TPU xử lý thị giác máy tính.'),
    ('linh-kien-chu-dong', 'top258pn', 'TOP258PN', 'Texas Instruments', 13000, NULL, 12, 'imgs/product_12.jpg', FALSE, FALSE, TRUE, '{"section":"bestseller","package":"DIP-8C","application":"IC nguồn xung Offline"}', 'IC nguồn xung tích hợp Mosfet công suất cao dòng TOPSwitch-HX chính hãng.')
) AS v(category_slug, slug, name, brand, price, sale_price, warranty_months, image_url, is_freeship, is_new, is_bestseller, specs, description)
JOIN categories c ON c.slug = v.category_slug
ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  brand = EXCLUDED.brand,
  price = EXCLUDED.price,
  sale_price = EXCLUDED.sale_price,
  warranty_months = EXCLUDED.warranty_months,
  image_url = EXCLUDED.image_url,
  is_freeship = EXCLUDED.is_freeship,
  is_new = EXCLUDED.is_new,
  is_bestseller = EXCLUDED.is_bestseller,
  specs = EXCLUDED.specs,
  description = EXCLUDED.description;

-- Biến thể SKU & tồn kho khớp với số lượng hiển thị trên trang chủ
INSERT INTO product_variants (product_id, sku, variant_name, color, size, stock, price_override)
SELECT p.id, v.sku, v.variant_name, v.color, v.size, v.stock, NULL
FROM (
  VALUES
    ('cd4511', 'CC-CD4511-DIP16', 'Đóng gói DIP-16 (Cắm chân)', 'Đen IC', 'DIP-16', 7),
    ('cd4511', 'CC-CD4511-SOP16', 'Đóng gói SOP-16 (Dán SMD)', 'Đen IC', 'SOP-16', 5),
    ('yynmos-1', 'CC-YYNMOS-STD', 'Bản chuẩn 15A/30A', 'Xanh dương', '34x17mm', 56),
    ('grove-lcd-1602', 'CC-GLCD-RGB', 'Nền xanh / Chữ trắng I2C', 'Xanh dương', '16x2', 27),
    ('el817', 'CC-EL817-DIP4', 'DIP-4 chân cắm', 'Đen', 'DIP-4', 10),
    ('apds-9900', 'CC-APDS9900-MOD', 'Module hàn sẵn header', 'Tím', '14x14mm', 57),
    ('re200b', 'CC-RE200B-TO5', 'Đầu cảm biến TO-5', 'Kim loại', 'TO-5', 62),
    ('gy-63-ms5611', 'CC-GY63-STD', 'Module GY-63 I2C/SPI', 'Xanh dương', '19x13mm', 5),
    ('lcd-1602', 'CC-LCD1602-BL', 'Nền xanh dương 5V', 'Xanh dương', '16x2', 6),
    ('lcd-1602', 'CC-LCD1602-GR', 'Nền xanh lá 5V', 'Xanh lá', '16x2', 4),
    ('usbulc6-2m6', 'CC-USBULC6-SMD', 'SOT-23-6L ESD', 'Đen', 'SOT-23-6L', 22),
    ('fep30gp-e3-45', 'CC-FEP30GP-TO247', 'Chân cắm TO-247AC', 'Đen', 'TO-247', 3),
    ('tq2', 'CC-TQ2-5V', 'Cuộn hút 5V DC', 'Trắng', 'DIP-10', 20),
    ('tq2', 'CC-TQ2-12V', 'Cuộn hút 12V DC', 'Trắng', 'DIP-10', 14),
    ('bav99lt1g', 'CC-BAV99-SOT23', 'Diode đôi SOT-23', 'Đen', 'SOT-23', 72),
    ('e180-zg120b-tb', 'CC-E180-USB', 'Kèm USB Test Board', 'Đen', 'Kit USB', 60),
    ('mach-cau-h', 'CC-CAUH-STD', 'Mạch Cầu H đôi DC', 'Đỏ', '43x43mm', 15),
    ('ft232', 'CC-FT232RL-MINI', 'USB Mini / Type-C 3.3V-5V', 'Đỏ', '36x18mm', 26),
    ('mosfet-cap-nhiet', 'CC-MOSHEAT-24V', 'Kèm tản nhiệt nhôm lớn', 'Đen', '60x50mm', 10),
    ('cp2102', 'CC-CP2102-6P', '6 chân USB-A / Micro', 'Xanh dương', '26x16mm', 34),
    ('bmx055-imu', 'CC-BMX055-9DOF', 'Module 9-DOF I2C/SPI', 'Tím', '20x15mm', 58),
    ('udoo-neo-bs', 'CC-UDOO-NEO', 'Bản Basic Full WiFi/BT', 'Xanh lá', '85x59mm', 7),
    ('roc-rk3328-cc', 'CC-ROCRK-2G', 'RAM 2GB DDR4', 'Đen', '85x56mm', 3),
    ('msp-exp430g2', 'CC-MSP430-LP', 'Kit LaunchPad chính hãng TI', 'Đỏ', 'LaunchPad', 17),
    ('drv8833-mini', 'CC-DRV8833-STD', 'Bản Mini 2 kênh 1.5A', 'Đen', '18x16mm', 45),
    ('cd4066bm-ic', 'CC-CD4066-SOP14', 'IC dán SOP-14', 'Đen', 'SOP-14', 120),
    ('kitpic-16f', 'CC-KITPIC-FULL', 'Bộ Full kèm mạch nạp', 'Xanh dương', 'Board lớn', 9),
    ('lcd-oled', 'CC-OLED-096-WH', '0.96 inch Chữ trắng I2C', 'Đen', '0.96 inch', 28),
    ('lcd-oled', 'CC-OLED-096-BL', '0.96 inch Vàng-Xanh I2C', 'Đen', '0.96 inch', 20),
    ('nano-pi-m1-kit', 'CC-NANOPI-M1', 'Bản 1GB RAM H3', 'Xanh dương', '64x50mm', 14),
    ('raspberry-pi-5', 'CC-RPI5-KIT', 'Gói linh kiện / Kit Pi 5', 'Xanh lá', 'Chuẩn Pi 5', 25),
    ('smd-1808', 'CC-SMD1808-5A', 'Cầu chì dán 5A 125V', 'Trắng sứ', '1808', 200),
    ('mcr708a1', 'CC-MCR708-TO220', 'SCR 4A 600V', 'Đen', 'TO-220', 40),
    ('orange-pi-2g-iot', 'CC-OPI-2GIOT', 'Bản chuẩn 256MB + GSM', 'Xanh dương', '67x42mm', 18),
    ('motorbit-driver', 'CC-MOTORBIT-V1', 'Driver cho micro:bit', 'Đen', '82x62mm', 21),
    ('pic16f877a-kit', 'CC-PIC877A-KIT', 'Kèm IC PIC16F877A-I/P', 'Xanh lá', '90x70mm', 16),
    ('asus-tinker-edge-t', 'CC-TINKER-EDGET', 'Bản Edge TPU 2GB RAM', 'Đen', '85x56mm', 4),
    ('top258pn', 'CC-TOP258PN-DIP', 'DIP-8C chính hãng', 'Đen', 'DIP-8C', 85)
) AS v(product_slug, sku, variant_name, color, size, stock)
JOIN products p ON p.slug = v.product_slug
ON CONFLICT (sku) DO UPDATE SET
  variant_name = EXCLUDED.variant_name,
  color = EXCLUDED.color,
  size = EXCLUDED.size,
  stock = EXCLUDED.stock;

-- Mã giảm giá đang kích hoạt
INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, usage_limit, used_count, is_active, expires_at) VALUES
  ('CYBER10', 'Giảm 10% tối đa 50.000đ cho đơn linh kiện từ 150.000đ', 'PERCENT', 10, 150000, 50000, 500, 42, TRUE, NOW() + INTERVAL '180 days'),
  ('CYBER50K', 'Giảm trực tiếp 50.000đ cho đơn từ 500.000đ', 'FIXED', 50000, 500000, 50000, 200, 18, TRUE, NOW() + INTERVAL '180 days'),
  ('FREESHIP', 'Miễn phí vận chuyển (tối đa 30.000đ) cho đơn từ 300.000đ', 'FREESHIP', 30000, 300000, 30000, 1000, 115, TRUE, NOW() + INTERVAL '365 days')
ON CONFLICT (code) DO UPDATE SET
  description = EXCLUDED.description,
  discount_type = EXCLUDED.discount_type,
  discount_value = EXCLUDED.discount_value,
  min_order_amount = EXCLUDED.min_order_amount,
  max_discount = EXCLUDED.max_discount,
  is_active = EXCLUDED.is_active,
  expires_at = EXCLUDED.expires_at;

-- Đơn hàng mẫu (có PII trong DB để test cơ chế ẩn PII khi đưa vào prompt AI)
INSERT INTO orders (
  order_code, customer_name, customer_phone, shipping_address,
  order_status, payment_status, payment_method,
  subtotal, discount_amount, coupon_code, shipping_fee, final_amount
) VALUES
  ('CC-202601', 'Nguyễn Văn An', '0901234567', '14 Đường 53, P. Tân Tạo, Q. Bình Tân, TP.HCM', 'SHIPPING', 'PAID', 'VNPAY', 350000, 35000, 'CYBER10', 0, 315000),
  ('CC-202602', 'Trần Thị Bình', '0912345678', '65 Lê Lợi, Phường Bến Nghé, Quận 1, TP.HCM', 'PROCESSING', 'UNPAID', 'COD', 280000, 0, NULL, 25000, 305000),
  ('CC-202603', 'Lê Minh Khang', '0987654321', '268 Lý Thường Kiệt, Quận 10, TP.HCM', 'DELIVERED', 'PAID', 'MOMO', 1300000, 50000, 'CYBER50K', 0, 1250000)
ON CONFLICT (order_code) DO UPDATE SET
  order_status = EXCLUDED.order_status,
  payment_status = EXCLUDED.payment_status,
  payment_method = EXCLUDED.payment_method,
  subtotal = EXCLUDED.subtotal,
  discount_amount = EXCLUDED.discount_amount,
  coupon_code = EXCLUDED.coupon_code,
  shipping_fee = EXCLUDED.shipping_fee,
  final_amount = EXCLUDED.final_amount;

-- Chi tiết sản phẩm của đơn hàng mẫu (reset theo order_code để seed idempotent)
DELETE FROM order_items WHERE order_id IN (
  SELECT id FROM orders WHERE order_code IN ('CC-202601', 'CC-202602', 'CC-202603')
);

INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_name, quantity, unit_price)
SELECT o.id, p.id, pv.id, p.name, pv.variant_name, x.qty, x.unit_price
FROM (
  VALUES
    ('CC-202601', 'grove-lcd-1602', 'CC-GLCD-RGB', 2, 100000),
    ('CC-202601', 'ft232', 'CC-FT232RL-MINI', 1, 110000),
    ('CC-202601', 'yynmos-1', 'CC-YYNMOS-STD', 2, 20000),
    ('CC-202602', 'cp2102', 'CC-CP2102-6P', 1, 160000),
    ('CC-202602', 'gy-63-ms5611', 'CC-GY63-STD', 1, 120000),
    ('CC-202603', 'kitpic-16f', 'CC-KITPIC-FULL', 1, 1300000)
) AS x(order_code, product_slug, sku, qty, unit_price)
JOIN orders o ON o.order_code = x.order_code
JOIN products p ON p.slug = x.product_slug
JOIN product_variants pv ON pv.sku = x.sku;
