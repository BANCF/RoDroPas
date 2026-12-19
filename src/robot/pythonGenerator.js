/**
 * Bộ sinh mã Python chỉ xem từ các khối Blockly (để học sinh đối chiếu với Python trên POJ).
 * Kèm chương trình mẫu chuẩn theo docs/05-backlog.md (D14).
 */
import * as Blockly from 'blockly';

const ORDER_NONE = 99;
const ORDER_ATOMIC = 0;

export const robotPythonGenerator = new Blockly.Generator('Python');
robotPythonGenerator.INDENT = '    ';

robotPythonGenerator.scrub_ = function scrub(block, code, thisOnly) {
  const nextBlock = block.nextConnection && block.nextConnection.targetBlock();
  if (nextBlock && !thisOnly) {
    return code + robotPythonGenerator.blockToCode(nextBlock);
  }
  return code;
};

const val = (block, name, fallback = '0') =>
  robotPythonGenerator.valueToCode(block, name, ORDER_NONE) || fallback;

robotPythonGenerator.forBlock.rb_on_start = () => '# Bắt đầu khi bấm Chạy\n';
robotPythonGenerator.forBlock.rb_wait_button = () => 'cho_nhan_nut()\n';

robotPythonGenerator.forBlock.rb_line_init = (b) =>
  `khoi_tao_do_line(toc_do=${val(b, 'SPEED', '40')}, trai=${val(b, 'LEFT', '100')}, phai=${val(b, 'RIGHT', '100')})\n`;
robotPythonGenerator.forBlock.rb_line_calibrate = () => 'hieu_chuan_den_trang()\n';
robotPythonGenerator.forBlock.rb_line_until_junction = (b) =>
  `do_line_den_giao_lo("${b.getFieldValue('TYPE')}", qua_ms=${val(b, 'PASS_MS', '200')})\n`;
robotPythonGenerator.forBlock.rb_line_for_time = (b) =>
  `do_line_trong(${val(b, 'MS', '1000')})\n`;
robotPythonGenerator.forBlock.rb_line_turn = (b) =>
  `re_den_kenh("${b.getFieldValue('DIR')}", toc_do=${val(b, 'SPEED', '30')}, kenh=${b.getFieldValue('CHANNEL')})\n`;

robotPythonGenerator.forBlock.rb_move_time = (b) =>
  `chay_dong_co(trai=${val(b, 'LEFT', '50')}, phai=${val(b, 'RIGHT', '50')}, ms=${val(b, 'MS', '1000')})\n`;
robotPythonGenerator.forBlock.rb_move_distance = (b) =>
  `chay_quang_duong(cong_suat=${val(b, 'POWER', '50')}, mm=${val(b, 'DIST', '200')})\n`;
robotPythonGenerator.forBlock.rb_move_until_sensor = (b) =>
  `chay_den_cam_bien(cong_suat=${val(b, 'POWER', '40')}, kenh=${b.getFieldValue('CHANNEL')}, gap="${b.getFieldValue('COLOR')}")\n`;
robotPythonGenerator.forBlock.rb_set_motor = (b) =>
  `dat_cong_suat("${b.getFieldValue('PORT')}", ${val(b, 'POWER', '50')})\n`;
robotPythonGenerator.forBlock.rb_stop_motors = () => 'dung_dong_co()\n';

robotPythonGenerator.forBlock.rb_gray_value = (b) => [
  `doc_kenh_xam(${b.getFieldValue('CHANNEL')})`,
  ORDER_ATOMIC,
];
robotPythonGenerator.forBlock.rb_gray_is_black = (b) => [
  `kenh_thay_den(${b.getFieldValue('CHANNEL')})`,
  ORDER_ATOMIC,
];
robotPythonGenerator.forBlock.rb_ultrasonic_mm = () => ['doc_sieu_am_mm()', ORDER_ATOMIC];
robotPythonGenerator.forBlock.rb_elapsed_s = () => ['thoi_gian_chay_s()', ORDER_ATOMIC];

robotPythonGenerator.forBlock.rb_wait_ms = (b) => `cho_ms(${val(b, 'MS', '500')})\n`;
robotPythonGenerator.forBlock.rb_repeat_n = (b) => {
  const times = val(b, 'TIMES', '1');
  const body = robotPythonGenerator.statementToCode(b, 'DO') || '    pass\n';
  return `for _ in range(int(${times})):\n${body}`;
};
robotPythonGenerator.forBlock.rb_repeat_forever = (b) => {
  const body = robotPythonGenerator.statementToCode(b, 'DO') || '    pass\n';
  return `while True:\n${body}`;
};
robotPythonGenerator.forBlock.rb_repeat_until = (b) => {
  const cond = val(b, 'COND', 'True');
  const body = robotPythonGenerator.statementToCode(b, 'DO') || '    pass\n';
  return `while not (${cond}):\n${body}`;
};
robotPythonGenerator.forBlock.rb_if = (b) => {
  const cond = val(b, 'COND', 'False');
  const body = robotPythonGenerator.statementToCode(b, 'DO') || '    pass\n';
  return `if ${cond}:\n${body}`;
};
robotPythonGenerator.forBlock.rb_if_else = (b) => {
  const cond = val(b, 'COND', 'False');
  const yes = robotPythonGenerator.statementToCode(b, 'DO') || '    pass\n';
  const no = robotPythonGenerator.statementToCode(b, 'ELSE') || '    pass\n';
  return `if ${cond}:\n${yes}else:\n${no}`;
};

robotPythonGenerator.forBlock.rb_lcd_print = (b) =>
  `hien_thi(${val(b, 'TEXT', '""')})\n`;
robotPythonGenerator.forBlock.rb_lcd_clear = () => 'xoa_man_hinh()\n';
robotPythonGenerator.forBlock.rb_beep = () => 'phat_bip()\n';

// Khối chuẩn Toán / Logic / Biến
robotPythonGenerator.forBlock.math_number = (b) => [String(b.getFieldValue('NUM')), ORDER_ATOMIC];
robotPythonGenerator.forBlock.text = (b) => [JSON.stringify(b.getFieldValue('TEXT') || ''), ORDER_ATOMIC];
robotPythonGenerator.forBlock.logic_boolean = (b) => [
  b.getFieldValue('BOOL') === 'TRUE' ? 'True' : 'False',
  ORDER_ATOMIC,
];
robotPythonGenerator.forBlock.logic_negate = (b) => [`not (${val(b, 'BOOL', 'False')})`, 10];
robotPythonGenerator.forBlock.logic_compare = (b) => {
  const ops = { EQ: '==', NEQ: '!=', LT: '<', LTE: '<=', GT: '>', GTE: '>=' };
  const op = ops[b.getFieldValue('OP')] || '==';
  return [`${val(b, 'A', '0')} ${op} ${val(b, 'B', '0')}`, 8];
};
robotPythonGenerator.forBlock.logic_operation = (b) => {
  const op = b.getFieldValue('OP') === 'AND' ? 'and' : 'or';
  return [`(${val(b, 'A', 'False')} ${op} ${val(b, 'B', 'False')})`, 9];
};
robotPythonGenerator.forBlock.math_arithmetic = (b) => {
  const ops = { ADD: '+', MINUS: '-', MULTIPLY: '*', DIVIDE: '/', POWER: '**' };
  const op = ops[b.getFieldValue('OP')] || '+';
  return [`(${val(b, 'A', '0')} ${op} ${val(b, 'B', '0')})`, 6];
};
robotPythonGenerator.forBlock.variables_get = (b) => {
  const name = b.getField('VAR')?.getText() || 'bien';
  return [name.replace(/\s+/g, '_'), ORDER_ATOMIC];
};
robotPythonGenerator.forBlock.variables_set = (b) => {
  const name = (b.getField('VAR')?.getText() || 'bien').replace(/\s+/g, '_');
  return `${name} = ${val(b, 'VALUE', '0')}\n`;
};
robotPythonGenerator.forBlock.math_change = (b) => {
  const name = (b.getField('VAR')?.getText() || 'bien').replace(/\s+/g, '_');
  return `${name} += ${val(b, 'DELTA', '1')}\n`;
};

export function generatePythonFromWorkspace(workspace) {
  robotPythonGenerator.init(workspace);
  const startBlocks = workspace.getBlocksByType('rb_on_start', true);
  if (startBlocks.length === 0) {
    return '# Kéo khối "khi bấm ▶ Chạy" vào vùng làm việc để bắt đầu.\n';
  }
  const code = startBlocks
    .map((b) => robotPythonGenerator.blockToCode(b))
    .join('\n');
  return code || '# Chưa có lệnh nào.\n';
}

const numIn = (n) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
const txtIn = (t) => ({ shadow: { type: 'text', fields: { TEXT: t } } });

/**
 * Chương trình mẫu chuẩn theo docs/05-backlog.md (D14):
 * Khởi tạo -> đến ngã tư -> rẽ phải -> đến nhánh trái (bỏ qua ngã ba) -> rẽ trái -> dò line 800 ms -> dừng
 */
export function getSampleProgramJson() {
  return {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'rb_on_start',
          x: 28,
          y: 24,
          next: {
            block: {
              type: 'rb_line_init',
              inputs: { SPEED: numIn(40), LEFT: numIn(100), RIGHT: numIn(100) },
              next: {
                block: {
                  type: 'rb_line_until_junction',
                  fields: { TYPE: 'nga_ba_tu' },
                  inputs: { PASS_MS: numIn(300) },
                  next: {
                    block: {
                      type: 'rb_line_turn',
                      fields: { DIR: 'phai', CHANNEL: '3' },
                      inputs: { SPEED: numIn(30) },
                      next: {
                        block: {
                          type: 'rb_line_until_junction',
                          fields: { TYPE: 'nhanh_trai_bo_qua_nga_ba' },
                          inputs: { PASS_MS: numIn(300) },
                          next: {
                            block: {
                              type: 'rb_lcd_print',
                              inputs: { TEXT: txtIn('Qua nhánh trái') },
                              next: {
                                block: {
                                  type: 'rb_line_turn',
                                  fields: { DIR: 'trai', CHANNEL: '3' },
                                  inputs: { SPEED: numIn(30) },
                                  next: {
                                    block: {
                                      type: 'rb_line_for_time',
                                      inputs: { MS: numIn(800) },
                                      next: {
                                        block: { type: 'rb_stop_motors' },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      ],
    },
  };
}
