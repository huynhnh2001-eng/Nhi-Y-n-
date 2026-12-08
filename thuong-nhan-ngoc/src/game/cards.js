// Bộ bài gốc của Thương Nhân Ngọc: 90 thẻ (40 cấp 1, 30 cấp 2, 20 cấp 3) và 10 quý tộc.
// Giá thẻ được sinh từ các "khuôn" giá, xoay vòng theo màu để mỗi màu cân bằng như nhau.

export const COLORS = ['w', 'u', 'g', 'r', 'k'];
export const ALL = [...COLORS, 'o'];

export const GEM_INFO = {
  w: { name: 'Kim cương', color: '#F2F4F8', ink: '#1B1F2B', card: '#DCE1EA', cardInk: '#1B1F2B' },
  u: { name: 'Lam ngọc', color: '#3D7BE0', ink: '#FFFFFF', card: '#2E6BD1', cardInk: '#FFFFFF' },
  g: { name: 'Lục bảo', color: '#2FB27A', ink: '#FFFFFF', card: '#1E9A64', cardInk: '#FFFFFF' },
  r: { name: 'Hồng ngọc', color: '#E0475B', ink: '#FFFFFF', card: '#D23F4E', cardInk: '#FFFFFF' },
  k: { name: 'Hắc ngọc', color: '#4A4A58', ink: '#FFFFFF', card: '#34343F', cardInk: '#FFFFFF' },
  o: { name: 'Vàng', color: '#E8B54A', ink: '#1A1406', card: 'transparent', cardInk: '#A9B2C8' },
};

// Mỗi khuôn: [điểm, giá theo độ lệch màu d = 0..4], d = 0 là chính màu của thẻ.
const T1 = [
  [0, [0, 1, 1, 1, 1]],
  [0, [0, 1, 2, 1, 1]],
  [0, [0, 2, 2, 0, 1]],
  [0, [1, 0, 0, 1, 3]],
  [0, [0, 2, 0, 2, 0]],
  [0, [0, 0, 3, 0, 0]],
  [0, [0, 0, 1, 2, 2]],
  [1, [0, 0, 0, 4, 0]],
];
const T2 = [
  [1, [2, 3, 0, 0, 3]],
  [1, [0, 2, 0, 3, 3]],
  [2, [0, 0, 1, 4, 2]],
  [2, [0, 5, 3, 0, 0]],
  [2, [0, 0, 5, 0, 0]],
  [3, [6, 0, 0, 0, 0]],
];
const T3 = [
  [3, [0, 3, 3, 5, 3]],
  [4, [0, 0, 0, 7, 0]],
  [4, [3, 0, 0, 6, 3]],
  [5, [3, 0, 0, 7, 0]],
];

function build(tier, shapes) {
  const out = [];
  COLORS.forEach((color, ci) => {
    shapes.forEach(([pts, shape], si) => {
      const cost = { w: 0, u: 0, g: 0, r: 0, k: 0 };
      shape.forEach((n, d) => {
        cost[COLORS[(ci + d) % 5]] += n;
      });
      out.push({ id: `t${tier}-${color}-${si}`, tier, color, pts, cost });
    });
  });
  return out;
}

export function makeDecks() {
  return [build(1, T1), build(2, T2), build(3, T3)];
}

const NOBLE_NAMES = [
  'Bá tước Lam Sơn', 'Nữ hầu Thanh Vân', 'Công tước Hải Đăng', 'Quận chúa Ngọc Lan', 'Tể tướng Bạch Mã',
  'Phu nhân Hồng Liên', 'Hầu tước Kim Phong', 'Quận công Lục Giang', 'Nữ bá tước Huyền Châu', 'Thân vương Đông Hải',
];

export function makeNobles() {
  const nobles = [];
  for (let i = 0; i < 5; i += 1) {
    const a = COLORS[i];
    const b = COLORS[(i + 1) % 5];
    nobles.push({ id: `n4-${i}`, req: { [a]: 4, [b]: 4 } });
  }
  for (let i = 0; i < 5; i += 1) {
    const req = {};
    for (let d = 0; d < 3; d += 1) req[COLORS[(i + d) % 5]] = 3;
    nobles.push({ id: `n3-${i}`, req });
  }
  return nobles.map((n, i) => ({ ...n, pts: 3, name: NOBLE_NAMES[i], look: i }));
}
