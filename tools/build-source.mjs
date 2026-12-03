// Build source identity is the checked-out Git commit, never the PR merge environment SHA.
import {execFileSync} from 'node:child_process';
export function buildSource(root,env=process.env,git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()){
 const source_commit=git('rev-parse','HEAD');
 const source_tree=git('rev-parse','HEAD^{tree}');
 if(!/^[a-f0-9]{40}$/.test(source_commit)||!/^[a-f0-9]{40}$/.test(source_tree))throw new Error('invalid Git source identity');
 if(env.WZH_SOURCE_COMMIT && env.WZH_SOURCE_COMMIT!==source_commit)throw new Error('declared source commit differs from checkout');
 if(git('status','--porcelain','--untracked-files=no'))throw new Error('tracked source is dirty; refusing to label package with a clean commit');
 return {source_commit,source_tree};
}

export function assertTrackedInputs(root,inputs){
 // Literal pathspecs prevent a new wildcard-named file from matching unrelated tracked inputs.
 execFileSync('git',['--literal-pathspecs','ls-files','--error-unmatch','--',...inputs],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
}
