/*
  This file only exists to expose inner axe-core functionality for testing prior to being able to support ES6 imports in our tests.
  TODO: remove `_thisWillBeDeletedDoNotUse` once we can support imports in our tests
*/
import Audit from './base/audit';
import CheckResult from './base/check-result';
import Check from './base/check';
import Context from './base/context';
import metadataFunctionMap from './base/metadata-function-map';
import RuleResult from './base/rule-result';
import Rule from './base/rule';

import { reporters } from './public/reporter';

import failureSummary from './reporters/helpers/failure-summary';
import incompleteFallbackMessage from './reporters/helpers/incomplete-fallback-msg';
import processAggregate from './reporters/helpers/process-aggregate';

import { external } from './public/external-apis';
import { setDefaultFrameMessenger } from './utils/frame-messenger';
import {
  cacheNodeSelectors,
  getNodesMatchingExpression
} from './utils/selector-cache';
import { convertSelector as utilsConvertSelector } from './utils/matches';
import { convertSelector as domConvertSelector } from '../commons/dom/matches-selector';
import { isFixedPositionToViewport } from '../commons/dom/is-fixed-position';
import { abortRequests } from './utils/parse-crossorigin-stylesheet';

import {
  nativelyHidden,
  displayHidden,
  visibilityHidden,
  contentVisibiltyHidden,
  ariaHidden,
  opacityHidden,
  scrollHidden,
  overflowHidden,
  clipHidden,
  areaHidden,
  detailsHidden
} from '../commons/dom/visibility-methods';
import appendText from '../commons/text/append-text';

const _thisWillBeDeletedDoNotUse = {
  base: {
    Audit,
    CheckResult,
    Check,
    Context,
    RuleResult,
    Rule,
    metadataFunctionMap
  },
  public: {
    reporters,
    external
  },
  helpers: {
    failureSummary,
    incompleteFallbackMessage,
    processAggregate
  },
  utils: {
    setDefaultFrameMessenger,
    cacheNodeSelectors,
    getNodesMatchingExpression,
    convertSelector: utilsConvertSelector,
    abortRequests
  },
  commons: {
    dom: {
      nativelyHidden,
      displayHidden,
      visibilityHidden,
      contentVisibiltyHidden,
      ariaHidden,
      opacityHidden,
      scrollHidden,
      overflowHidden,
      clipHidden,
      areaHidden,
      detailsHidden,
      convertSelector: domConvertSelector,
      isFixedPositionToViewport
    },
    text: {
      appendText
    }
  }
};

export default _thisWillBeDeletedDoNotUse;
