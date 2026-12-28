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
static Picture texture[16], screen;
static const Pose poses[] = {{"idle", 0, 3, 0.014, 0.040, 0.018},
                             {"blink", 0, 1.2, 0.009, 0.012, 0.038},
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
                             {"responding", 3, 3, 0.032, 0.055, 0.049},
                             {"listening", 10, 3, 0.045, 0.074, 0.052}};
double smooth(double a, double b, double x) {
  double v = clamp((x - a) / (b - a), 0., 1.);
  return v * v * (3 - 2 * v);
}
double sq(double x) { return x * x; }
string number(int n) { return (n < 10 ? "0" : "") + to_string(n); }

// Bind the drawing to a shallow torso and a rounded head. Keep the waist fixed.
// The two side locks and ribbon tips lag the neck. Wrists have separate pivots.
Vertex project(const Pose &p, int u, int v, double t) {
  const double inhale = (1 - cos(t)) * .5;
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
  double roll = p.tilt * sin(t);
  double yaw = p.turn * sin(t * 2 - .4);
  double pitch = p.nod * sin(t * 2);
  double rise = p.breath * inhale;
  if (p.key == 15)
    rise += 3 * (1 - cos(3 * t));
  if (p.name == "blink")
    pitch = p.nod * exp(-sq((t - 3.14) / .7));
  if (p.key == 10)
    pitch += .035 * sin(3 * t);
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
  X += tips * (1 - wrist) * p.tilt * 36 * sin(t - .85);
  if (wrist > 0) {
    double direction = x < 0 ? 1 : -1;
    double angle =
        direction * (p.key == 15 ? .07 : .13) * sin((p.key == 4 ? 3 : 2) * t);
    double dx = x + direction * 65, dy = v - 202;
    X += wrist * (dx * (cos(angle) - 1) - dy * sin(angle));
    Y += wrist * (dx * sin(angle) + dy * (cos(angle) - 1));
  }
  if (p.key == 3) {
    // The mouth closes around the lip line between syllables.
    double closed = .5 + .5 * cos(5 * t + .8 * sin(3 * t));
    Y -= .76 * closed * (v - 140) * smooth(19, 7, abs(v - 140)) *
         smooth(17, 8, abs(u - 120));
  }
  return {X + 124, Y + 163, double(u), double(v)};
}

void triangle(Vertex a, Vertex b, Vertex c, int key, int frame) {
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
      if (key == 0 && frame >= 24 && frame <= 35 && v > 98 && v < 122 &&
          u > 85 && u < 161) {
        cel = (frame >= 27 && frame <= 32) ? 2 : 1;
        if (cel == 2)
          v += 11;
        if (cel == 1)
          v += 3;
      }
      if (key == 12 && frame >= 35 && frame < 39 && v > 104 && v < 127 &&
          u > 72 && u < 150)
        cel = 13;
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
  for (int i = 0; i < 16; i++) {
    ifstream file(root / "keys" / (number(i) + ".webp"), ios::binary);
    vector<unsigned char> data((istreambuf_iterator<char>(file)), {});
    int w, h;
    if (!WebPGetInfo(data.data(), data.size(), &w, &h) || w != W || h != H ||
        !WebPDecodeRGBAInto(data.data(), data.size(), texture[i][0].data(),
                            sizeof(Picture), W * 4))
      throw runtime_error("Invalid key " + number(i));
  }
  for (const auto &p : poses) {
    auto folder = root / "motion" / p.name;
    fs::create_directories(folder);
    for (int frame = 0; frame < 60; frame++) {
      screen.fill({});
      Vertex grid[H / step + 1][W / step + 1];
      for (int y = 0; y <= H / step; y++)
        for (int x = 0; x <= W / step; x++) {
          grid[y][x] = project(p, x * step, y * step, tau * frame / 60);
          if (!x || !y)
            continue;
          int tick = p.name == "idle" ? -1 : frame;
          triangle(grid[y - 1][x - 1], grid[y - 1][x], grid[y][x], p.key, tick);
          triangle(grid[y - 1][x - 1], grid[y][x], grid[y][x - 1], p.key, tick);
        }
      // Resolve 2x supersampling in premultiplied alpha to avoid dark fringes.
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
