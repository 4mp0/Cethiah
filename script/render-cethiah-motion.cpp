// Offline sprite baker. Build with c++ -O2 -std=c++17
// script/render-cethiah-motion.cpp -lwebp. Takes the character directory. No
// compiler or libwebp dependency at runtime.
#include <algorithm>
#include <array>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>
#include <webp/decode.h>
#include <webp/encode.h>

namespace fs = std::filesystem;
using namespace std;
constexpr int W = 248, H = 280, step = 4;
constexpr double tau = 6.283185307179586;
using Pixel = array<unsigned char, 4>;
using Picture = array<Pixel, W * H>;
struct Vertex {
  double x, y, u, v;
};
struct Pose {
  string name;
  int key;
  double breath, tilt, turn, nod;
};
static Picture texture[25], screen;
static const Pose poses[] = {{"idle", 16, 3, 0.014, 0.040, 0.018},
                             {"blink", 16, 1.2, 0.009, 0.012, 0.038},
                             {"greeting", 4, 4, 0.055, 0.070, 0.034},
                             {"happy", 7, 4, 0.065, 0.055, 0.042},
                             {"annoyed", 12, 2, 0.020, 0.096, 0.028},
                             {"curious", 9, 3, 0.048, 0.055, 0.038},
                             {"sleepy", 2, 4, 0.032, 0.022, 0.066},
                             {"thinking", 8, 3, 0.026, 0.062, 0.026},
                             {"working", 12, 2, 0.016, 0.055, 0.048},
                             {"concerned", 14, 3, 0.028, 0.066, 0.042},
                             {"celebrating", 15, 6, 0.047, 0.046, 0.042},
                             {"affectionate", 6, 3, 0.032, 0.045, 0.035},
                             {"shy", 1, 2, 0.040, 0.065, 0.055},
                             {"responding", 16, 3, 0.032, 0.055, 0.049},
                             {"listening", 10, 3, 0.045, 0.074, 0.052}};
double smooth(double a, double b, double x) {
  double v = clamp((x - a) / (b - a), 0., 1.);
  return v * v * (3 - 2 * v);
}
double sq(double x) { return x * x; }
string number(int n) { return (n < 10 ? "0" : "") + to_string(n); }

// Pose timing in ticks, with asymmetric ease into a hold and out of it.
// A second take continues from the same neutral key but has different beats.
struct Acting {
  double rise = 0, roll = 0, turn = 0, nod = 0, wrist = 0, hand = 0, look = 0,
         up = 0, lip = 0, lag = 0;
  int lid = 0, mouth = 0;
};
Acting direction(const Pose &p, double f) {
  const auto &n = p.name;
  double t = tau * f / 60;
  auto beat = [f](double start, double peak, double hold, double end) {
    return smooth(start, peak, f) * smooth(end, hold, f);
  };
  Acting m;
  // Normal respiration is shorter on intake and longer on release.
  m.rise = p.breath * (.8 * beat(0, 21, 23, 60) + .2 * (1 - cos(t)) * .5);
  m.roll = .003 * sin(t);
  m.turn = .006 * sin(t);
  m.lag = .5 * sin(t);
  if (n == "blink") {
    if (f >= 20 && f <= 33) {
      int distance = min(int(f) - 20, 33 - int(f));
      m.lid = distance < 2 ? 1 : distance < 4 ? 2 : 3;
    }
    m.nod = -.024 * beat(16, 27, 28, 46);
  } else if (n == "idle") {
    m.look = 2.4 * beat(22, 25, 33, 37);
    m.turn += .041 * beat(23, 32, 35, 51);
    m.roll -= .014 * beat(25, 35, 38, 58);
  } else if (n == "idleAlt") {
    if (f >= 8 && f <= 18) m.lid = 8;
    m.up = 1.4 * beat(8, 10, 18, 21);
    m.roll += .018 * beat(10, 20, 24, 39);
    m.turn -= .034 * beat(9, 16, 18, 31);
    m.rise *= .67;
  } else if (n == "greeting" || n == "affectionate" || n == "happy") {
    double effort = n == "greeting" ? 1 : n == "happy" ? .69 : .37;
    m.wrist =
        effort * (.17 * beat(1, 7, 7, 13) - .16 * beat(13, 18, 19, 25) +
                  .15 * beat(25, 30, 30, 36) - .10 * beat(36, 42, 42, 49) +
                  .035 * beat(49, 53, 53, 59));
    m.hand = effort * 6 * beat(1, 10, 31, 55);
    m.roll += p.tilt * 1.7 * beat(2, 17, 27, 57);
    m.turn -= p.turn * beat(0, 11, 16, 44);
    m.nod = p.nod * (beat(3, 13, 13, 25) - .55 * beat(25, 33, 34, 50));
    m.lag += 2 * beat(9, 23, 25, 59);
  } else if (n == "celebrating") {
    // Anticipation, spring up, land, then a smaller rebound.
    double lift = -3 * beat(0, 5, 5, 10) + 8 * beat(9, 16, 17, 27) -
                  2 * beat(26, 30, 30, 34) + 4 * beat(33, 39, 39, 50);
    m.rise += lift;
    m.wrist = .111 * beat(6, 19, 23, 32) + .06 * beat(33, 41, 41, 54);
    m.hand = lift * .72;
    m.nod = .057 * beat(11, 19, 21, 31) - .029 * beat(31, 37, 39, 55);
    m.roll += .052 * beat(6, 19, 23, 45);
  } else if (n == "working" || n == "workingAlt" || n == "annoyed") {
    bool alt = n == "workingAlt";
    m.look = alt ? 2.5 * beat(5, 8, 22, 25) - 1.5 * beat(26, 28, 41, 44)
                 : -2.8 * beat(8, 10, 15, 18) + 2 * beat(21, 23, 38, 41);
    m.turn += (alt ? .067 : -.058) * beat(9, 17, 23, 37);
    m.nod = -.045 * beat(3, 12, 26, 47) + .022 * beat(45, 51, 51, 58);
    m.up = .8 * beat(26, 30, 43, 47);
    m.lid = (alt ? f >= 14 && f < 17 : f >= 40 && f < 43) ? 2 : 0;
    if (n == "annoyed")
      m.turn += .089 * beat(24, 32, 37, 54);
  } else if (n == "thinking" || n == "thinkingAlt" || n == "curious") {
    bool alt = n == "thinkingAlt";
    m.look = alt ? -1.8 * beat(26, 29, 41, 45) : 2.4 * beat(5, 8, 24, 28);
    m.up = alt ? .8 * beat(17, 20, 28, 34) : -1.6 * beat(7, 10, 30, 34);
    m.roll += (alt ? -.045 : .057) * beat(7, 21, 29, 53);
    m.turn += (alt ? -.04 : .065) * beat(10, 18, 26, 45);
    m.nod = (alt ? -.046 : .051) * beat(7, 20, 32, 56);
  } else if (n == "listening" || n == "listeningAlt") {
    bool alt = n == "listeningAlt";
    m.nod = alt ? -.078 * beat(17, 24, 25, 39)
                : -.06 * beat(6, 12, 12, 20) - .041 * beat(20, 25, 25, 36);
    m.roll -= (alt ? .058 : .025) * beat(4, 18, 33, 57);
    m.turn -= .055 * beat(2, 16, 26, 55);
    m.look = -1.5 * beat(5, 8, 34, 39);
  } else if (n == "responding" || n == "respondingAlt") {
    bool alt = n == "respondingAlt";
    m.lip = alt ? .74 * beat(1, 4, 6, 10) + beat(11, 15, 17, 21) +
                      .48 * beat(23, 26, 26, 30) + .85 * beat(38, 42, 45, 50)
                : beat(2, 5, 6, 10) + .47 * beat(10, 13, 14, 18) +
                      .82 * beat(19, 23, 24, 28) + beat(33, 38, 39, 44) +
                      .56 * beat(45, 48, 50, 54);
    // Hold distinct drawn mouth shapes between the closed and open beats.
    if (m.lip > .18) {
      bool rounded = alt ? f < 10 || f > 35 : f > 17 && f < 30;
      bool smile = alt ? f > 21 && f < 31 : f > 10 && f < 18;
      m.mouth = smile ? 7 : rounded ? 6 : m.lip > .64 ? 5 : 4;
    }
    m.nod = alt ? .03 * beat(4, 13, 17, 32) - .063 * beat(36, 42, 43, 55)
                : -.056 * beat(0, 7, 9, 21) + .034 * beat(26, 39, 41, 56);
    m.roll += (alt ? -.04 : .043) * beat(6, 19, 23, 49);
    m.look = (alt ? 2 : -2) * beat(25, 28, 34, 37);
  } else {
    // Concern and shyness look down and then return to the viewer.
    m.nod = -p.nod * beat(0, 14, 34, 57);
    m.roll += p.tilt * beat(6, 24, 35, 58);
    m.turn -= p.turn * beat(3, 17, 31, 55);
    m.up = 1.5 * beat(4, 7, 37, 41);
    m.look = -1.8 * beat(9, 12, 29, 32);
  }
  return m;
}

// Bind the drawing to a shallow torso and a rounded head. Keep the waist fixed.
// The two side locks and ribbon tips lag the neck. Wrists have separate pivots.
Vertex project(const Pose &p, int u, int v, const Acting &m) {
  const double inhale = m.rise / 4.;
  double x = u - 124., y = v - 163.;
  double upper = smooth(278, 175, v);
  double head = smooth(188, 132, v);
  double left = smooth(-33, -64, x) * smooth(104, 146, v) * smooth(233, 187, v);
  double right = smooth(33, 64, x) * smooth(104, 146, v) * smooth(233, 187, v);
  double wrist = (p.key == 4 || p.key == 7) ? left
                 : p.key == 6               ? right
                 : p.key == 15              ? left + right
                                            : 0;
  head *= 1 - wrist;
  double roll = m.roll, yaw = m.turn, pitch = m.nod, rise = m.rise;
  // Keep the thinking hand with the chin and let the listening palm follow the
  // ear.
  if (p.key == 8 || p.key == 9 || p.key == 10)
    head = max(head,
               smooth(221, 150, v) * smooth(130, 160, v) * smooth(155, 97, u));
  double radius = sqrt(max(0., 1 - sq(x / 89) - sq((y + 74) / 98)));
  double z = head * (16 + 48 * radius) + (1 - head) * upper * 22;
  double a = yaw * head, b = pitch * head, c = roll * head;
  double hx = cos(a) * x + sin(a) * z, hz = -sin(a) * x + cos(a) * z;
  double hy = cos(b) * y - sin(b) * hz;
  double depth = sin(b) * y + cos(b) * hz;
  double perspective = 920 / (920 + z - depth);
  double X = (hx * cos(c) - hy * sin(c)) * perspective;
  double Y = (hy * cos(c) + hx * sin(c)) * perspective - rise * upper;
  X += x * .014 * inhale * smooth(144, 204, v) * upper;
  double tips =
      smooth(86, 155, v) * smooth(206, 171, v) * smooth(27, 62, abs(x));
  X += tips * (1 - wrist) * m.lag;
  if (wrist > 0) {
    double direction = x < 0 ? 1 : -1;
    double angle = direction * m.wrist;
    Y -= wrist * m.hand;
    double dx = x + direction * 65, dy = v - 202;
    X += wrist * (dx * (cos(angle) - 1) - dy * sin(angle));
    Y += wrist * (dx * sin(angle) + dy * (cos(angle) - 1));
  }
  return {X + 124, Y + 163, double(u), double(v)};
}

void triangle(Vertex a, Vertex b, Vertex c, int key, const Acting &m) {
  double det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
  if (det <= 0)
    return;
  for (int y = max(0, int(floor(min({a.y, b.y, c.y}))));
       y < min(double(H), max({a.y, b.y, c.y})); y++)
    for (int x = max(0, int(floor(min({a.x, b.x, c.x}))));
         x < min(double(W), max({a.x, b.x, c.x})); x++) {
      double dx = x + .5 - a.x, dy = y + .5 - a.y;
      double s = (dx * (c.y - a.y) - dy * (c.x - a.x)) / det;
      double r = ((b.x - a.x) * dy - (b.y - a.y) * dx) / det;
      if (s < -1e-7 || r < -1e-7 || s + r > 1.0000001)
        continue;
      double u = a.u + s * (b.u - a.u) + r * (c.u - a.u);
      double v = a.v + s * (b.v - a.v) + r * (c.v - a.v);
      // Swap eye cels only, without replacing the body or doubling the outline.
      int cel = key;
      if (key == 16 && m.lid && v > 101 && v < 129 && u > 81 && u < 166)
        cel += m.lid;
      if (key == 16 && m.mouth && v > 139 && v < 161 && u > 110 && u < 138)
        cel += m.mouth;
      if (key == 12 && m.lid && v > 104 && v < 127 && u > 72 && u < 150)
        cel = 13;
      // Paired eye saccades lead a change in head direction. Preserve the
      // eyelid edge.
      const int eyes[17][4] = {{101, 110, 144, 110},
                               {100, 114, 142, 113},
                               {},
                               {94, 113, 136, 106},
                               {},
                               {},
                               {},
                               {},
                               {93, 111, 135, 117},
                               {94, 91, 136, 98},
                               {66, 129, 108, 124},
                               {},
                               {92, 119, 134, 119},
                               {},
                               {96, 114, 139, 110},
                               {},
                               {101, 115, 146, 115}};
      if (cel == key && (m.look || m.up) && eyes[key][0]) {
        auto eye = eyes[key];
        int k = u < (eye[0] + eye[2]) * .5 ? 0 : 2;
        double iris =
            smooth(12, 5, abs(u - eye[k])) * smooth(8, 3, abs(v - eye[k + 1]));
        u -= m.look * iris;
        v -= m.up * iris;
      }
      // Bilinear filtering keeps subpixel motion smooth along fine hair
      // strands.
      u = clamp(u - .5, 0., W - 1.001);
      v = clamp(v - .5, 0., H - 1.001);
      int i = int(v) * W + int(u);
      double fx = u - int(u), fy = v - int(v);
      auto &dst = screen[y * W + x];
      const auto &src = texture[cel];
      for (int c = 0; c < 4; c++) {
        double top = src[i][c] * (1 - fx) + src[i + 1][c] * fx;
        double bottom = src[i + W][c] * (1 - fx) + src[i + W + 1][c] * fx;
        dst[c] = static_cast<unsigned char>(top * (1 - fy) + bottom * fy + .5);
      }
    }
}
int main(int argc, char **argv) {
  if (argc != 2)
    return 2;
  auto root = fs::path(argv[1]) / "sprites";
  for (int i = 0; i < 25; i++) {
    ifstream file(root / "keys" / (number(i) + ".webp"), ios::binary);
    vector<unsigned char> data((istreambuf_iterator<char>(file)), {});
    int w, h;
    if (!WebPGetInfo(data.data(), data.size(), &w, &h) || w != W || h != H ||
        !WebPDecodeRGBAInto(data.data(), data.size(), texture[i][0].data(),
                            sizeof(Picture), W * 4))
      throw runtime_error("Invalid key " + number(i));
  }
  for (auto p : poses) {
    for (int take = 0; take < 2; take++) {
      if (take == 1) {
        if (p.name != "idle" && p.name != "responding" && p.name != "working" &&
            p.name != "thinking" && p.name != "listening")
          break;
        p.name += "Alt";
      }
      auto folder = root / "motion" / p.name;
      fs::create_directories(folder);
      for (int frame = 0; frame < 60; frame++) {
        const auto acting = direction(p, frame);
        screen.fill({});
        Vertex grid[H / step + 1][W / step + 1];
        for (int y = 0; y <= H / step; y++)
          for (int x = 0; x <= W / step; x++) {
            grid[y][x] = project(p, x * step, y * step, acting);
            if (!x || !y)
              continue;

            triangle(grid[y - 1][x - 1], grid[y - 1][x], grid[y][x], p.key,
                     acting);
            triangle(grid[y - 1][x - 1], grid[y][x], grid[y][x - 1], p.key,
                     acting);
          }
        // Resolve 2x supersampling in premultiplied alpha to avoid dark
        // fringes.
        array<Pixel, W * H / 4> out;
        for (int y = 0; y < H; y += 2)
          for (int x = 0; x < W; x += 2) {
            int a = 0, rgb[3] = {};
            for (int offset : {0, 1, W, W + 1}) {
              auto px = screen[y * W + x + offset];
              a += px[3];
              for (int i = 0; i < 3; i++)
                rgb[i] += px[i] * px[3];
            }
            auto &px = out[y / 2 * (W / 2) + x / 2];
            for (int i = 0; i < 3; i++)
              px[i] = a ? rgb[i] / a : 0;
            px[3] = (a + 2) / 4;
          }
        unsigned char *encoded = nullptr;
        size_t bytes =
            WebPEncodeRGBA(out[0].data(), W / 2, H / 2, W * 2, 90, &encoded);
        if (!bytes)
          throw runtime_error("WebP encode failed");
        ofstream file(folder / (number(frame) + ".webp"), ios::binary);
        file.write(reinterpret_cast<char *>(encoded), bytes);
        WebPFree(encoded);
        if (!file)
          throw runtime_error("Frame write failed");
      }
    }
  }
}
