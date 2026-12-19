// BÀI 4: CHƯƠNG TRÌNH CHÍNH CỦA TAY CẦM
// Đọc 2 cần gạt và công tắc, gửi sang drone 50 lần mỗi giây.
// Cần 2 thư viện trong thư mục thu_vien và ESP32 core bản 2.0.17.

#include <WifiEspNow.h>
#include <EspNowRcLink.h>

#if ESP_ARDUINO_VERSION_MAJOR >= 3
#error "Hay cai ESP32 core ban 2.0.17. Ban 3.x bien dich duoc nhung tay cam khong ket noi duoc voi drone."
#endif

const int CHAN_GA    = 34;  // cần trái, lên/xuống
const int CHAN_XOAY  = 35;  // cần trái, trái/phải
const int CHAN_NGANG = 33;  // cần phải, trái/phải
const int CHAN_DOC   = 32;  // cần phải, lên/xuống
const int CHAN_KHOA  = 25;  // công tắc khóa động cơ, đầu còn lại nối GND

// Nếu gạt cần mà số chạy ngược thì đổi false thành true (hoặc ngược lại)
const bool DAO_GA    = true;
const bool DAO_XOAY  = false;
const bool DAO_NGANG = false;
const bool DAO_DOC   = true;

const int VUNG_CHET = 100;   // cần lệch ít hơn mức này thì coi như đang ở giữa
const int GA_TOI_DA = 1800;  // giới hạn ga khi mới tập, tối đa là 2000

EspNowRcLink::Transmitter phat;

int giuaGa, giuaXoay, giuaNgang, giuaDoc;  // giá trị khi cần ở giữa
bool canGatTot = true;    // false nếu lúc bật máy cần không ở giữa
bool daThayTat = false;   // đã thấy công tắc ở vị trí TẮT chưa
unsigned long lanGuiTruoc = 0;

// Đọc 8 lần rồi lấy trung bình cho đỡ nhiễu
int docCan(int chan) {
  int tong = 0;
  for (int i = 0; i < 8; i++) {
    tong = tong + analogRead(chan);
  }
  return tong / 8;
}

// Độ lệch của cần so với vị trí giữa, trong vùng chết thì bằng 0
int tinhLech(int giaTri, int giua, bool dao) {
  int lech = giaTri - giua;
  if (dao) lech = -lech;

  if (lech > VUNG_CHET) return lech - VUNG_CHET;
  if (lech < -VUNG_CHET) return lech + VUNG_CHET;
  return 0;
}

// Đổi độ lệch thành số từ 1000 đến 2000, ở giữa là 1500
int doiCan(int giaTri, int giua, bool dao) {
  int lech = tinhLech(giaTri, giua, dao);
  int kq = 1500 + lech * 500 / 1600;
  return constrain(kq, 1000, 2000);
}

// Ga: buông tay hoặc kéo xuống là 1000 (không ga), đẩy lên mới tăng
int doiGa(int giaTri, int giua, bool dao) {
  int lech = tinhLech(giaTri, giua, dao);
  if (lech <= 0) return 1000;
  int kq = 1000 + lech * (GA_TOI_DA - 1000) / 1600;
  return constrain(kq, 1000, GA_TOI_DA);
}

bool oGiua(int giaTri) {
  return giaTri > 1400 && giaTri < 2600;
}

void setup() {
  Serial.begin(115200);
  pinMode(CHAN_KHOA, INPUT_PULLUP);

  // Lúc bật máy KHÔNG chạm vào cần, để máy ghi nhớ vị trí giữa
  delay(500);
  giuaGa = docCan(CHAN_GA);
  giuaXoay = docCan(CHAN_XOAY);
  giuaNgang = docCan(CHAN_NGANG);
  giuaDoc = docCan(CHAN_DOC);

  if (!oGiua(giuaGa) || !oGiua(giuaXoay) || !oGiua(giuaNgang) || !oGiua(giuaDoc)) {
    canGatTot = false;
  }

  phat.begin(true);
}

void loop() {
  if (millis() - lanGuiTruoc >= 20) {
    lanGuiTruoc = millis();

    int ngang = doiCan(docCan(CHAN_NGANG), giuaNgang, DAO_NGANG);
    int doc = doiCan(docCan(CHAN_DOC), giuaDoc, DAO_DOC);
    int ga = doiGa(docCan(CHAN_GA), giuaGa, DAO_GA);
    int xoay = doiCan(docCan(CHAN_XOAY), giuaXoay, DAO_XOAY);

    // Phải gạt công tắc về TẮT ít nhất một lần rồi mới được BẬT động cơ
    bool congTacBat = (digitalRead(CHAN_KHOA) == LOW);
    if (!congTacBat) daThayTat = true;

    int khoa = 1000;  // 1000: khóa động cơ, 2000: cho phép quay
    if (congTacBat && daThayTat && canGatTot) khoa = 2000;

    phat.setChannel(0, ngang);
    phat.setChannel(1, doc);
    phat.setChannel(2, ga);
    phat.setChannel(3, xoay);
    phat.setChannel(4, khoa);
    phat.commit();

    if (!canGatTot) {
      Serial.println("LOI: can gat khong o giua luc bat may. Kiem tra day roi bat lai.");
    } else {
      Serial.printf("Ngang %d  Doc %d  Ga %d  Xoay %d  Khoa %d\n", ngang, doc, ga, xoay, khoa);
    }
  }

  phat.update();
}
