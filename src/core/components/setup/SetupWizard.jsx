import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { ArrowLeft, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { WIZARD_QUESTIONS, SIMPLE_SYMPTOMS, decodeSymptom } from './IssueDefinitions';

export default function SetupWizard({ onComplete, onCancel }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [diagnosis, setDiagnosis] = useState(null);

  const currentQuestion = WIZARD_QUESTIONS[currentStep];
  
  // Filter options based on previous answers (dynamic logic)
  const getFilteredOptions = () => {
    if (!currentQuestion) return [];
    
    let options = currentQuestion.options;
    
    // Dynamic filtering based on previous answers
    if (currentQuestion.id === 'what' && answers.where) {
      // Filter "what" options based on "where" answer
      const phaseMap = {
        'braking': ['skids', 'wiggles', 'nose_drops'],
        'turn_in': ['wont_turn', 'turns_suddenly', 'delay'],
        'mid_corner': ['pushes_wide', 'back_out', 'floaty', 'bouncing'],
        'exit': ['slides', 'wont_accelerate', 'spins_tyres'],
        'high_speed': ['unstable'],
        'bumps': ['thrown_around']
      };
      
      const allowedIds = phaseMap[answers.where] || [];
      options = options.filter(opt => allowedIds.includes(opt.id));
    }
    
    if (currentQuestion.id === 'which_end' && answers.what) {
      // Some symptoms only affect one end
      const frontOnly = ['wont_turn', 'nose_drops', 'pushes_wide'];
      const rearOnly = ['slides', 'spins_tyres', 'back_out'];
      
      if (frontOnly.includes(answers.what)) {
        return options.filter(opt => opt.id === 'front');
      }
      if (rearOnly.includes(answers.what)) {
        return options.filter(opt => opt.id === 'rear');
      }
    }
    
    return options;
  };

  const handleAnswer = (optionId) => {
    const newAnswers = { ...answers, [currentQuestion.id]: optionId };
    setAnswers(newAnswers);

    // Check if we can diagnose now
    const decoded = decodeSymptom(newAnswers);
    
    if (decoded.confidence >= 0.8 || currentStep >= WIZARD_QUESTIONS.length - 1) {
      // Diagnosis complete
      setDiagnosis(decoded);
    } else {
      // Move to next question
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
      setDiagnosis(null);
    }
  };

  const handleComplete = () => {
    if (diagnosis) {
      onComplete(diagnosis.technicalIssues);
    }
  };

  const handleReset = () => {
    setCurrentStep(0);
    setAnswers({});
    setDiagnosis(null);
  };

  if (diagnosis) {
    return (
      <Card className="bg-gradient-to-br from-purple-500/10 to-cyan-500/10 border-purple-500/30">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-400" />
            Diagnosis Complete
            <Badge className="bg-green-500/20 text-green-400 border-green-500/30 ml-auto">
              {Math.round(diagnosis.confidence * 100)}% Match
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Simple Description */}
          <div className="bg-white/5/50 rounded-lg p-4 border border-cyan-500/30">
            <p className="text-cyan-400 font-medium text-sm mb-2">What You're Experiencing:</p>
            <p className="text-white text-base">{diagnosis.simpleDescription}</p>
          </div>

          {/* Technical Issues Identified */}
          <div className="space-y-2">
            <p className="text-white/80 text-sm font-medium">Technical Issues Identified:</p>
            {diagnosis.technicalIssues.map((issue, idx) => (
              <div key={idx} className="bg-white/10 rounded-lg p-3 border border-white/15">
                <p className="text-white text-sm">{issue}</p>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              onClick={handleReset}
              variant="outline"
              className="flex-1"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Start Over
            </Button>
            <Button
              onClick={handleComplete}
              className="flex-1 bg-gradient-to-r from-purple-600 to-cyan-600"
            >
              Get Setup Advice
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const filteredOptions = getFilteredOptions();

  return (
    <Card className="bg-gradient-to-br from-purple-500/10 to-cyan-500/10 border-purple-500/30">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            Setup Wizard
          </CardTitle>
          <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30">
            Step {currentStep + 1} of {WIZARD_QUESTIONS.length}
          </Badge>
        </div>
        <p className="text-white/60 text-sm mt-2">
          Answer a few simple questions to diagnose your car's handling
        </p>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-white/60">
            <span>Progress</span>
            <span>{Math.round(((currentStep + 1) / WIZARD_QUESTIONS.length) * 100)}%</span>
          </div>
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-purple-500 to-cyan-500 transition-all duration-300"
              style={{ width: `${((currentStep + 1) / WIZARD_QUESTIONS.length) * 100}%` }}
            />
          </div>
        </div>

        {/* Question */}
        <div className="space-y-4">
          <div className="bg-white/5/50 rounded-lg p-4 border border-purple-500/30">
            <p className="text-white text-lg font-medium">{currentQuestion.question}</p>
            {currentQuestion.hint && (
              <p className="text-white/80 text-sm mt-2">{currentQuestion.hint}</p>
            )}
          </div>

          {/* Options */}
          <div className="grid grid-cols-1 gap-3">
            {filteredOptions.map((option) => (
              <button
                key={option.id}
                onClick={() => handleAnswer(option.id)}
                className="bg-white/10 hover:bg-white/10 border border-white/15 hover:border-purple-500/50 rounded-lg p-4 text-left transition-all group"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-white font-medium group-hover:text-purple-400 transition-colors">
                      {option.label}
                    </p>
                    {option.description && (
                      <p className="text-white/60 text-sm mt-1">{option.description}</p>
                    )}
                  </div>
                  <ArrowRight className="w-5 h-5 text-white/40 group-hover:text-purple-400 transition-colors flex-shrink-0 ml-3" />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Navigation */}
        <div className="flex gap-3 pt-4 border-t border-white/10">
          <Button
            onClick={handleBack}
            variant="outline"
            disabled={currentStep === 0}
            className="flex-1"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button
            onClick={onCancel}
            variant="outline"
            className="flex-1"
          >
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}