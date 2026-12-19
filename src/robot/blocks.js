/**
 * Định nghĩa 7 nhóm khối tiếng Việt cho Khu Robot dò line (Blockly Apache 2.0, renderer zelos).
 * Màu sắc và tên khối tự đặt theo docs/06-robot-do-line.md.
 */
import * as Blockly from 'blockly';

export const BLOCK_COLORS = {
  event: '#e2a50a',
  motion: '#3d7ee6',
  line: '#0f9d78',
  sensor: '#2aa8cf',
  control: '#ef8a22',
  math: '#d6455d',
  display: '#8a5cf6',
};

let initialized = false;

export function registerRobotBlocks() {
  if (initialized) return;
  initialized = true;

  Blockly.defineBlocksWithJsonArray([
    // 1. Sự kiện
    {
      type: 'rb_on_start',
      message0: 'khi bấm ▶ Chạy',
      nextStatement: null,
      colour: BLOCK_COLORS.event,
      hat: 'cap',
      tooltip: 'Bắt đầu chương trình khi bấm nút Chạy trên sa bàn.',
    },
    {
      type: 'rb_wait_button',
      message0: 'Chờ nhấn nút trên robot',
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.event,
      tooltip: 'Tạm dừng chương trình cho đến khi bấm nút ảo dưới sa bàn.',
    },

    // 2. Dò line (nổi nhất)
    {
      type: 'rb_line_init',
      message0: 'Khởi tạo dò line · tốc độ %1 trái %2 %% phải %3 %%',
      args0: [
        { type: 'input_value', name: 'SPEED', check: 'Number' },
        { type: 'input_value', name: 'LEFT', check: 'Number' },
        { type: 'input_value', name: 'RIGHT', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.line,
      tooltip: 'Đặt tốc độ dò line (0–100) và tỉ lệ công suất từng bánh (0–100%).',
    },
    {
      type: 'rb_line_calibrate',
      message0: 'Hiệu chuẩn đen trắng',
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.line,
      tooltip: 'Kéo robot lên vạch đen rồi ra nền trắng để hiệu chuẩn cảm biến xám.',
    },
    {
      type: 'rb_line_until_junction',
      message0: 'Dò line đến %1 đi qua %2 ms',
      args0: [
        {
          type: 'field_dropdown',
          name: 'TYPE',
          options: [
            ['ngã ba hoặc ngã tư', 'nga_ba_tu'],
            ['nhánh trái', 'nhanh_trai'],
            ['nhánh phải', 'nhanh_phai'],
            ['nhánh trái (bỏ qua ngã ba)', 'nhanh_trai_bo_qua_nga_ba'],
            ['nhánh phải (bỏ qua ngã ba)', 'nhanh_phai_bo_qua_nga_ba'],
          ],
        },
        { type: 'input_value', name: 'PASS_MS', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.line,
      tooltip: 'Bám vạch đến loại giao lộ đã chọn, sau đó chạy thẳng thêm đúng thời gian đi qua rồi dừng.',
    },
    {
      type: 'rb_line_for_time',
      message0: 'Dò line trong %1 ms',
      args0: [{ type: 'input_value', name: 'MS', check: 'Number' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.line,
      tooltip: 'Bám vạch trong khoảng thời gian (ms) rồi dừng động cơ.',
    },
    {
      type: 'rb_line_turn',
      message0: 'Rẽ %1 tốc độ %2 đến kênh %3',
      args0: [
        {
          type: 'field_dropdown',
          name: 'DIR',
          options: [
            ['trái', 'trai'],
            ['phải', 'phai'],
          ],
        },
        { type: 'input_value', name: 'SPEED', check: 'Number' },
        {
          type: 'field_dropdown',
          name: 'CHANNEL',
          options: [
            ['2', '2'],
            ['3', '3'],
            ['4', '4'],
          ],
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.line,
      tooltip: 'Quay tại chỗ đến khi kênh cảm biến đã chọn gặp vạch đen.',
    },

    // 3. Chuyển động
    {
      type: 'rb_move_time',
      message0: 'Chạy động cơ trái %1 phải %2 trong %3 ms',
      args0: [
        { type: 'input_value', name: 'LEFT', check: 'Number' },
        { type: 'input_value', name: 'RIGHT', check: 'Number' },
        { type: 'input_value', name: 'MS', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.motion,
      tooltip: 'Chạy 2 bánh với công suất -100 đến 100 trong khoảng thời gian (ms).',
    },
    {
      type: 'rb_move_distance',
      message0: 'Chạy động cơ công suất %1 quãng đường %2 mm',
      args0: [
        { type: 'input_value', name: 'POWER', check: 'Number' },
        { type: 'input_value', name: 'DIST', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.motion,
      tooltip: 'Chạy thẳng theo quãng đường tính bằng mm rồi dừng.',
    },
    {
      type: 'rb_move_until_sensor',
      message0: 'Chạy động cơ công suất %1 đến khi kênh %2 gặp %3',
      args0: [
        { type: 'input_value', name: 'POWER', check: 'Number' },
        {
          type: 'field_dropdown',
          name: 'CHANNEL',
          options: [
            ['1', '1'],
            ['2', '2'],
            ['3', '3'],
            ['4', '4'],
            ['5', '5'],
          ],
        },
        {
          type: 'field_dropdown',
          name: 'COLOR',
          options: [
            ['đen', 'black'],
            ['trắng', 'white'],
          ],
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.motion,
      tooltip: 'Chạy thẳng đến khi cảm biến xám được chọn gặp vạch đen hoặc nền trắng.',
    },
    {
      type: 'rb_set_motor',
      message0: 'Đặt công suất cổng %1 là %2',
      args0: [
        {
          type: 'field_dropdown',
          name: 'PORT',
          options: [
            ['A (trái)', 'A'],
            ['B (phải)', 'B'],
          ],
        },
        { type: 'input_value', name: 'POWER', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.motion,
      tooltip: 'Đặt riêng công suất động cơ trái (A) hoặc phải (B), từ -100 đến 100.',
    },
    {
      type: 'rb_stop_motors',
      message0: 'Dừng động cơ',
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.motion,
      tooltip: 'Dừng ngay cả 2 động cơ.',
    },

    // 4. Cảm biến
    {
      type: 'rb_gray_value',
      message0: 'giá trị kênh xám %1',
      args0: [
        {
          type: 'field_dropdown',
          name: 'CHANNEL',
          options: [
            ['1', '1'],
            ['2', '2'],
            ['3', '3'],
            ['4', '4'],
            ['5', '5'],
          ],
        },
      ],
      output: 'Number',
      colour: BLOCK_COLORS.sensor,
      tooltip: 'Đọc giá trị độ tối kênh xám (0–4095).',
    },
    {
      type: 'rb_gray_is_black',
      message0: 'kênh %1 đang thấy đen?',
      args0: [
        {
          type: 'field_dropdown',
          name: 'CHANNEL',
          options: [
            ['1', '1'],
            ['2', '2'],
            ['3', '3'],
            ['4', '4'],
            ['5', '5'],
          ],
        },
      ],
      output: 'Boolean',
      colour: BLOCK_COLORS.sensor,
      tooltip: 'Trả về Đúng khi kênh xám đang nằm trên vạch đen.',
    },
    {
      type: 'rb_ultrasonic_mm',
      message0: 'khoảng cách siêu âm (mm)',
      output: 'Number',
      colour: BLOCK_COLORS.sensor,
      tooltip: 'Khoảng cách đến vật cản phía trước (20–2000 mm).',
    },
    {
      type: 'rb_elapsed_s',
      message0: 'thời gian từ lúc chạy (s)',
      output: 'Number',
      colour: BLOCK_COLORS.sensor,
      tooltip: 'Số giây đã trôi qua từ lúc bấm Chạy.',
    },

    // 5. Điều khiển
    {
      type: 'rb_wait_ms',
      message0: 'Chờ %1 ms',
      args0: [{ type: 'input_value', name: 'MS', check: 'Number' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.control,
      tooltip: 'Tạm chờ đúng khoảng thời gian (mili giây).',
    },
    {
      type: 'rb_repeat_n',
      message0: 'lặp lại %1 lần %2 %3',
      args0: [
        { type: 'input_value', name: 'TIMES', check: 'Number' },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'DO' },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.control,
    },
    {
      type: 'rb_repeat_forever',
      message0: 'lặp mãi %1 %2',
      args0: [
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'DO' },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.control,
    },
    {
      type: 'rb_repeat_until',
      message0: 'lặp đến khi %1 %2 %3',
      args0: [
        { type: 'input_value', name: 'COND', check: 'Boolean' },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'DO' },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.control,
    },
    {
      type: 'rb_if',
      message0: 'nếu %1 thì %2 %3',
      args0: [
        { type: 'input_value', name: 'COND', check: 'Boolean' },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'DO' },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.control,
    },
    {
      type: 'rb_if_else',
      message0: 'nếu %1 thì %2 %3 nếu không %4 %5',
      args0: [
        { type: 'input_value', name: 'COND', check: 'Boolean' },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'DO' },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'ELSE' },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.control,
    },

    // 7. Hiển thị
    {
      type: 'rb_lcd_print',
      message0: 'Hiện %1 lên màn hình robot',
      args0: [{ type: 'input_value', name: 'TEXT' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.display,
      tooltip: 'In chữ hoặc số lên màn hình giả lập của robot.',
    },
    {
      type: 'rb_lcd_clear',
      message0: 'Xóa màn hình robot',
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.display,
    },
    {
      type: 'rb_beep',
      message0: 'Phát tiếng bíp',
      previousStatement: null,
      nextStatement: null,
      colour: BLOCK_COLORS.display,
    },
  ]);

  // Việt hóa nhãn cơ bản của biến trong Blockly
  Blockly.Msg.NEW_VARIABLE = 'Tạo biến mới...';
  Blockly.Msg.RENAME_VARIABLE = 'Đổi tên biến...';
  Blockly.Msg.DELETE_VARIABLE = 'Xóa biến "%1"';
  Blockly.Msg.VARIABLES_SET = 'đặt %1 thành %2';
  Blockly.Msg.MATH_CHANGE_TITLE = 'tăng %1 thêm %2';
  Blockly.Msg.MATH_NUMBER_TOOLTIP = 'Một số.';
  Blockly.Msg.LOGIC_BOOLEAN_TRUE = 'đúng';
  Blockly.Msg.LOGIC_BOOLEAN_FALSE = 'sai';
  Blockly.Msg.LOGIC_NEGATE_TITLE = 'không phải %1';
}

const numShadow = (val) => ({
  shadow: { type: 'math_number', fields: { NUM: val } },
});
const textShadow = (val) => ({
  shadow: { type: 'text', fields: { TEXT: val } },
});

export const ROBOT_TOOLBOX = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: 'Sự kiện',
      colour: BLOCK_COLORS.event,
      contents: [
        { kind: 'block', type: 'rb_on_start' },
        { kind: 'block', type: 'rb_wait_button' },
      ],
    },
    {
      kind: 'category',
      name: 'Chuyển động',
      colour: BLOCK_COLORS.motion,
      contents: [
        {
          kind: 'block',
          type: 'rb_move_time',
          inputs: { LEFT: numShadow(50), RIGHT: numShadow(50), MS: numShadow(1000) },
        },
        {
          kind: 'block',
          type: 'rb_move_distance',
          inputs: { POWER: numShadow(50), DIST: numShadow(200) },
        },
        {
          kind: 'block',
          type: 'rb_move_until_sensor',
          inputs: { POWER: numShadow(40) },
        },
        {
          kind: 'block',
          type: 'rb_set_motor',
          inputs: { POWER: numShadow(50) },
        },
        { kind: 'block', type: 'rb_stop_motors' },
      ],
    },
    {
      kind: 'category',
      name: 'Dò line',
      colour: BLOCK_COLORS.line,
      contents: [
        {
          kind: 'block',
          type: 'rb_line_init',
          inputs: { SPEED: numShadow(40), LEFT: numShadow(100), RIGHT: numShadow(100) },
        },
        { kind: 'block', type: 'rb_line_calibrate' },
        {
          kind: 'block',
          type: 'rb_line_until_junction',
          inputs: { PASS_MS: numShadow(300) },
        },
        {
          kind: 'block',
          type: 'rb_line_for_time',
          inputs: { MS: numShadow(1000) },
        },
        {
          kind: 'block',
          type: 'rb_line_turn',
          inputs: { SPEED: numShadow(30) },
        },
      ],
    },
    {
      kind: 'category',
      name: 'Cảm biến',
      colour: BLOCK_COLORS.sensor,
      contents: [
        { kind: 'block', type: 'rb_gray_value' },
        { kind: 'block', type: 'rb_gray_is_black' },
        { kind: 'block', type: 'rb_ultrasonic_mm' },
        { kind: 'block', type: 'rb_elapsed_s' },
      ],
    },
    {
      kind: 'category',
      name: 'Điều khiển',
      colour: BLOCK_COLORS.control,
      contents: [
        { kind: 'block', type: 'rb_wait_ms', inputs: { MS: numShadow(500) } },
        { kind: 'block', type: 'rb_repeat_n', inputs: { TIMES: numShadow(2) } },
        { kind: 'block', type: 'rb_repeat_forever' },
        { kind: 'block', type: 'rb_repeat_until' },
        { kind: 'block', type: 'rb_if' },
        { kind: 'block', type: 'rb_if_else' },
      ],
    },
    {
      kind: 'category',
      name: 'Toán, biến',
      colour: BLOCK_COLORS.math,
      contents: [
        { kind: 'block', type: 'math_number', fields: { NUM: 10 } },
        { kind: 'block', type: 'text', fields: { TEXT: 'Xin chào' } },
        { kind: 'block', type: 'math_arithmetic' },
        { kind: 'block', type: 'logic_compare' },
        { kind: 'block', type: 'logic_operation' },
        { kind: 'block', type: 'logic_negate' },
        { kind: 'block', type: 'logic_boolean' },
        { kind: 'button', text: 'Tạo biến mới', callbackKey: 'CREATE_VARIABLE' },
        { kind: 'block', type: 'variables_set' },
        { kind: 'block', type: 'math_change', inputs: { DELTA: numShadow(1) } },
        { kind: 'block', type: 'variables_get' },
      ],
    },
    {
      kind: 'category',
      name: 'Hiển thị',
      colour: BLOCK_COLORS.display,
      contents: [
        { kind: 'block', type: 'rb_lcd_print', inputs: { TEXT: textShadow('Qua nhánh') } },
        { kind: 'block', type: 'rb_lcd_clear' },
        { kind: 'block', type: 'rb_beep' },
      ],
    },
  ],
};
