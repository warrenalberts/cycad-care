#!/bin/sh
# One-time: put aws on PATH for all shells (requires password for sudo).
set -e
AWS="$HOME/aws-cli/aws"
COMP="$HOME/aws-cli/aws_completer"
test -x "$AWS" || { echo "Missing $AWS — install AWS CLI first." >&2; exit 1; }
sudo mkdir -p /usr/local/bin
sudo ln -sf "$AWS" /usr/local/bin/aws
sudo ln -sf "$COMP" /usr/local/bin/aws_completer
echo "OK: $(command -v aws) — $(aws --version)"
