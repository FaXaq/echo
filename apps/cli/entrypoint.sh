#!/bin/sh
# With args: run the CLI (used by CD for one-off `db migrate` / `db migrate-down`).
# Without args: run the scheduler (daily maintenance jobs). It never exits, so the
# container also stays up as a Coolify resource you can exec/SSH into and run ad-hoc
# `echo <command>` invocations against.
if [ "$#" -eq 0 ]; then
  exec node dist/main.js scheduler start
else
  exec node dist/main.js "$@"
fi
