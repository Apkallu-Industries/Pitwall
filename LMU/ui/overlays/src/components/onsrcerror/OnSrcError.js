angular.module('onSrcError', []).directive('onSrcError', function() {
    return {
        link: function($scope, $elem, $attrs) {
            $elem.bind('error', function() {
                if ($attrs.onSrcError === 'disable') {
                    $elem.addClass('disabled');
                } else if ($attrs.src !== $attrs.onSrcError) {
                    $attrs.$set('src', $attrs.onSrcError);
                }
            });
        }
    }
});
