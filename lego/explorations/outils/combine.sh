#!/bin/bash
# combine.sh <sortie> <variante A> <variante B> [variante C…] : fusion à trois voies sur base.model.ts
V=/home/user/hihihi/lego/variants
out=$1; shift
cp $V/$1.model.ts /tmp/claude-0/s/505972600353/scratchpad/_merge.ts; shift
for v in "$@"; do
  git merge-file -p /tmp/claude-0/s/505972600353/scratchpad/_merge.ts $V/base.model.ts $V/$v.model.ts > /tmp/claude-0/s/505972600353/scratchpad/_merge2.ts
  echo "fusion $v : $? conflit(s)"
  mv /tmp/claude-0/s/505972600353/scratchpad/_merge2.ts /tmp/claude-0/s/505972600353/scratchpad/_merge.ts
done
mv /tmp/claude-0/s/505972600353/scratchpad/_merge.ts $V/$out.model.ts
grep -c '^<<<<<<<' $V/$out.model.ts
