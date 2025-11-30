#!/bin/bash

aptos move test --named-addresses deployer=default --skip-fetch-latest-git-deps

echo "done ✨"