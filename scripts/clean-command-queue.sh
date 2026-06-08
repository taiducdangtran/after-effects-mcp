#!/usr/bin/env bash
#
# clean-command-queue.sh — dọn hàng đợi IPC file-bridge của After Effects MCP.
#
# After Effects MCP nói chuyện với After Effects qua các file lệnh đặt trong
#   ~/after-effects-mcp/ae-mcp-commands/
# Mỗi lệnh để lại file rác: *.json (lệnh), *.response (phản hồi), *.processed
# (đã xử lý). Thư mục này đã được .gitignore nên không vào git, nhưng file rác
# tích lại theo thời gian (đã từng có ~850 file / 3.5MB). Server tự tạo lại thư
# mục khi khởi động, nên xoá sạch là an toàn.
#
# Mặc định: chỉ xoá file CŨ HƠN 60 phút (tránh đụng lệnh đang chạy).
# Dùng --all để xoá tất cả bất kể tuổi (chỉ chạy khi AE/server đang nghỉ).
#
# Cách dùng:
#   ./scripts/clean-command-queue.sh            # xoá file cũ hơn 60 phút
#   ./scripts/clean-command-queue.sh --all      # xoá tất cả
#   ./scripts/clean-command-queue.sh --age 10   # xoá file cũ hơn 10 phút
#   QUEUE_DIR=/path/khác ./scripts/clean-command-queue.sh

set -euo pipefail

QUEUE_DIR="${QUEUE_DIR:-$HOME/after-effects-mcp/ae-mcp-commands}"
AGE_MIN=60
DELETE_ALL=0

while [ $# -gt 0 ]; do
  case "$1" in
    --all)  DELETE_ALL=1; shift ;;
    --age)  AGE_MIN="${2:?--age cần 1 số phút}"; shift 2 ;;
    -h|--help)
      grep '^#' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Tham số lạ: $1 (xem --help)" >&2; exit 2 ;;
  esac
done

if [ ! -d "$QUEUE_DIR" ]; then
  echo "Không có thư mục queue: $QUEUE_DIR — không có gì để dọn."
  exit 0
fi

before_count=$(find "$QUEUE_DIR" -type f | wc -l | tr -d ' ')
before_size=$(du -sh "$QUEUE_DIR" 2>/dev/null | cut -f1)

if [ "$DELETE_ALL" -eq 1 ]; then
  echo "Xoá TẤT CẢ file trong $QUEUE_DIR ..."
  find "$QUEUE_DIR" -type f -delete
else
  echo "Xoá file cũ hơn ${AGE_MIN} phút trong $QUEUE_DIR ..."
  find "$QUEUE_DIR" -type f -mmin "+${AGE_MIN}" -delete
fi

after_count=$(find "$QUEUE_DIR" -type f | wc -l | tr -d ' ')
removed=$(( before_count - after_count ))

echo "Xong: gỡ ${removed} file (còn lại ${after_count}). Dung lượng trước: ${before_size:-?}."
