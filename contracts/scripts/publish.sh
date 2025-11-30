#!/bin/bash

aptos move publish --named-addresses deployer=default --skip-fetch-latest-git-deps

echo "done ✨"