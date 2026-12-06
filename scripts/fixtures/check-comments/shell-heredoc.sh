#!/bin/sh
# setup
# more setup
cat <<EOF
# not a comment one
# not a comment two
# not a comment three
# not a comment four
EOF
cat <<'EOF'
# not a comment one
# not a comment two
# not a comment three
# not a comment four
EOF
cat <<"EOF"
# not a comment one
# not a comment two
# not a comment three
# not a comment four
EOF
cat <<-EOF
	# not a comment one
	# not a comment two
	# not a comment three
	# not a comment four
	EOF
printf '%s\n' "# still heredoc" << EOF_NOT_CLOSED_IN_BODY
# not a comment one
# not a comment two
# not a comment three
# not a comment four
EOF_NOT_CLOSED_IN_BODY
echo "done" > /dev/null
# teardown
# more teardown
exit 0
